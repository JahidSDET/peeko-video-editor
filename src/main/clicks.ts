import { screen, type BrowserWindow, type Rectangle } from 'electron'
import { ALL_DISPLAYS_ID, type ClickEvent, type SessionOptions } from '../shared/types'

// Global mouse hook (works while other apps have focus). Loaded lazily so a
// missing native module only disables click effects instead of the whole app.
type Hook = typeof import('uiohook-napi')['uIOhook']
let hook: Hook | null = null
let hookFailed = false

function getHook(): Hook | null {
  if (hook || hookFailed) return hook
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    hook = (require('uiohook-napi') as typeof import('uiohook-napi')).uIOhook
  } catch (err) {
    hookFailed = true
    console.error('Mouse hook unavailable; click effects disabled', err)
  }
  return hook
}

// ------------------------------------------------------------ window bounds (Win32)

type RectFn = (hwnd: number) => Rectangle | null
let windowRect: RectFn | null | undefined

/** On-screen bounds of a foreign window in physical pixels, via DWM. */
function getWindowRectFn(): RectFn | null {
  if (windowRect !== undefined) return windowRect
  windowRect = null
  if (process.platform !== 'win32') return null
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const koffi = require('koffi') as typeof import('koffi')
    const RECT = koffi.struct('PEEKO_RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' })
    const dwm = koffi.load('dwmapi.dll')
    const user32 = koffi.load('user32.dll')
    const DwmGetWindowAttribute = dwm.func('__stdcall', 'DwmGetWindowAttribute', 'int32', ['intptr', 'uint32', koffi.out(koffi.pointer(RECT)), 'uint32'])
    const GetWindowRect = user32.func('__stdcall', 'GetWindowRect', 'int32', ['intptr', koffi.out(koffi.pointer(RECT))])
    const DWMWA_EXTENDED_FRAME_BOUNDS = 9
    windowRect = (hwnd) => {
      const r = { left: 0, top: 0, right: 0, bottom: 0 }
      // Extended frame bounds exclude the invisible resize border, matching what gets captured.
      const ok = DwmGetWindowAttribute(hwnd, DWMWA_EXTENDED_FRAME_BOUNDS, r, 16) === 0 || GetWindowRect(hwnd, r) !== 0
      if (!ok || r.right <= r.left || r.bottom <= r.top) return null
      return { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top }
    }
  } catch (err) {
    console.error('Window bounds unavailable; window click effects disabled', err)
  }
  return windowRect
}

// ------------------------------------------------------------ mapping

function unionBounds(rects: Rectangle[]): Rectangle {
  const x = Math.min(...rects.map((r) => r.x))
  const y = Math.min(...rects.map((r) => r.y))
  const right = Math.max(...rects.map((r) => r.x + r.width))
  const bottom = Math.max(...rects.map((r) => r.y + r.height))
  return { x, y, width: right - x, height: bottom - y }
}

function normalise(px: number, py: number, r: Rectangle): { x: number; y: number } | null {
  const x = (px - r.x) / r.width
  const y = (py - r.y) / r.height
  return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null
}

/**
 * The hook reports physical pixels. Screens are laid out in DIPs, so convert
 * first; window bounds from DWM are physical, so compare those directly.
 */
function mapClick(opts: SessionOptions, physX: number, physY: number): { x: number; y: number } | null {
  if (opts.sourceId.startsWith('window:')) {
    const hwnd = Number(opts.sourceId.split(':')[1])
    const rect = getWindowRectFn()?.(hwnd)
    return rect ? normalise(physX, physY, rect) : null
  }
  const dip = process.platform === 'win32' ? screen.screenToDipPoint({ x: physX, y: physY }) : { x: physX, y: physY }
  const displays = screen.getAllDisplays()
  if (opts.sourceId === ALL_DISPLAYS_ID) return normalise(dip.x, dip.y, unionBounds(displays.map((d) => d.bounds)))
  const display = displays.find((d) => String(d.id) === opts.displayId) ?? (displays.length === 1 ? displays[0] : undefined)
  return display ? normalise(dip.x, dip.y, display.bounds) : null
}

// ------------------------------------------------------------ session

let active: { opts: SessionOptions; target: BrowserWindow; ignore: () => Rectangle | null } | null = null
let listening = false

function onMouseDown(e: { x: number; y: number; button: unknown }): void {
  if (!active || active.target.isDestroyed()) return
  const button = e.button === 1 ? 'left' : e.button === 2 ? 'right' : null
  if (!button) return
  // Clicks on Peeko's own control bar are not part of the tutorial.
  const bar = active.ignore()
  if (bar) {
    const dip = process.platform === 'win32' ? screen.screenToDipPoint({ x: e.x, y: e.y }) : { x: e.x, y: e.y }
    if (dip.x >= bar.x && dip.x <= bar.x + bar.width && dip.y >= bar.y && dip.y <= bar.y + bar.height) return
  }
  const pos = mapClick(active.opts, e.x, e.y)
  if (!pos) return
  const click: ClickEvent = { ...pos, button }
  active.target.webContents.send('mouse:click', click)
}

/** Returns false when the hook could not be started. */
export function startClickTracking(opts: SessionOptions, target: BrowserWindow, ignore: () => Rectangle | null): boolean {
  stopClickTracking()
  const h = getHook()
  if (!h) return false
  active = { opts, target, ignore }
  if (!listening) {
    h.on('mousedown', onMouseDown)
    listening = true
  }
  try {
    h.start()
    return true
  } catch (err) {
    console.error('Could not start mouse hook', err)
    active = null
    return false
  }
}

export function stopClickTracking(): void {
  if (!active) return
  active = null
  try {
    hook?.stop()
  } catch {
    // already stopped
  }
}
