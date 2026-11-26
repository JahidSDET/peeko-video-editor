import {
  app,
  BrowserWindow,
  desktopCapturer,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeTheme,
  screen,
  session,
  shell,
  Tray
} from 'electron'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import { join } from 'node:path'
import type { AppInfo, LegalDoc, ResolvedTheme, ThemeSetting, ControlAction, FinishMeta, FinishResult, RecState, SessionOptions, SourceList } from '../shared/types'
import { startClickTracking, stopClickTracking } from './clicks'
import { transcodeToMp4 } from './ffmpeg'
import { icons } from './icons'
import {
  deleteRecording,
  describeRecording,
  handleMediaProtocol,
  listRecordings,
  openFile,
  registerMediaScheme,
  renameRecording,
  sanitizeFileName,
  showInFolder
} from './library'
import { getSettings, updateSettings } from './settings'

const HOTKEY_TOGGLE = 'CommandOrControl+Shift+R'
const HOTKEY_PAUSE = 'CommandOrControl+Shift+P'

let mainWindow: BrowserWindow | null = null
let barWindow: BrowserWindow | null = null
let tray: Tray | null = null
let recState: RecState = { status: 'idle', elapsedMs: 0, countdown: 0, micLevel: 0, saveProgress: 0 }
let quitAfterSave = false
let isQuitting = false

if (!app.requestSingleInstanceLock()) app.quit()
registerMediaScheme()
app.setAppUserModelId('com.local.peeko')

// ---------------------------------------------------------------- theme

const resolvedTheme = (): ResolvedTheme => (nativeTheme.shouldUseDarkColors ? 'dark' : 'light')

/** Native window colours that must match the CSS theme (title bar buttons, background). */
function themeColors(): { bg: string; bar: string; symbol: string } {
  return resolvedTheme() === 'dark'
    ? { bg: '#110f1d', bar: '#110f1d', symbol: '#c9c5e2' }
    : { bg: '#e9e9f3', bar: '#ececf5', symbol: '#4a4766' }
}

function applyThemeToWindows(): void {
  const c = themeColors()
  const theme = resolvedTheme()
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setBackgroundColor(c.bg)
    try {
      mainWindow.setTitleBarOverlay({ color: c.bar, symbolColor: c.symbol, height: 44 })
    } catch {
      // overlay not supported on this platform
    }
    mainWindow.webContents.send('theme:changed', theme)
  }
  if (barWindow && !barWindow.isDestroyed()) barWindow.webContents.send('theme:changed', theme)
}

// ---------------------------------------------------------------- windows

function loadRenderer(win: BrowserWindow, hash = ''): void {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (!app.isPackaged && devUrl) void win.loadURL(devUrl + (hash ? `#${hash}` : ''))
  else void win.loadFile(join(__dirname, '../renderer/index.html'), hash ? { hash } : undefined)
}

function hardenContents(win: BrowserWindow): void {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://') && !url.startsWith(process.env['ELECTRON_RENDERER_URL'] ?? '\u0000')) e.preventDefault()
  })
}

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 780,
    minWidth: 640,
    minHeight: 520,
    show: false,
    title: 'Peeko',
    icon: icons.app(),
    backgroundColor: themeColors().bg,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: themeColors().bar, symbolColor: themeColors().symbol, height: 44 },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      // Recording keeps running while the window is minimized.
      backgroundThrottling: false
    }
  })
  hardenContents(mainWindow)
  mainWindow.once('ready-to-show', () => mainWindow?.show())
  mainWindow.on('close', (e) => {
    const busy = ['recording', 'paused', 'countdown', 'preparing', 'saving'].includes(recState.status)
    if (!busy || quitAfterSave) return
    e.preventDefault()
    if (recState.status === 'saving') {
      dialog.showMessageBox(mainWindow!, {
        type: 'info',
        message: 'Your recording is still being saved.',
        detail: 'The app will close as soon as the MP4 is ready.'
      })
      quitAfterSave = true
      return
    }
    const choice = dialog.showMessageBoxSync(mainWindow!, {
      type: 'warning',
      buttons: ['Stop, save and quit', 'Keep recording'],
      defaultId: 0,
      cancelId: 1,
      message: 'A recording is in progress.',
      detail: 'Stop the recording and save it before closing?'
    })
    if (choice === 0) {
      quitAfterSave = true
      sendControl('stop')
    }
  })
  mainWindow.on('closed', () => {
    mainWindow = null
    barWindow?.destroy()
    barWindow = null
  })
  loadRenderer(mainWindow)
}

function createBarWindow(): BrowserWindow {
  const { workArea } = screen.getPrimaryDisplay()
  const width = 380
  const win = new BrowserWindow({
    width,
    height: 64,
    x: Math.round(workArea.x + (workArea.width - width) / 2),
    y: workArea.y + 16,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      backgroundThrottling: false
    }
  })
  win.setAlwaysOnTop(true, 'screen-saver')
  win.setVisibleOnAllWorkspaces(true)
  // Excluded from screen capture, so the bar never appears in the video.
  win.setContentProtection(true)
  hardenContents(win)
  win.on('closed', () => {
    if (barWindow === win) barWindow = null
  })
  loadRenderer(win, 'bar')
  return win
}

function sendControl(action: ControlAction): void {
  mainWindow?.webContents.send('control', action)
}

// ---------------------------------------------------------------- tray & hotkeys

function updateTray(): void {
  if (!tray) return
  const s = recState.status
  const active = s === 'recording' || s === 'paused'
  tray.setImage(s === 'recording' ? icons.recording() : s === 'paused' ? icons.paused() : icons.idle())
  tray.setToolTip(
    s === 'recording' ? 'Peeko: recording' : s === 'paused' ? 'Peeko: paused' : 'Peeko'
  )
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Show Peeko', click: showMain },
      { type: 'separator' },
      {
        label: active ? 'Stop recording' : 'Start recording',
        accelerator: HOTKEY_TOGGLE,
        enabled: s === 'idle' || active,
        click: () => sendControl('toggle')
      },
      {
        label: s === 'paused' ? 'Resume' : 'Pause',
        accelerator: HOTKEY_PAUSE,
        enabled: active,
        click: () => sendControl('pause')
      },
      { type: 'separator' },
      { label: 'Quit', click: () => mainWindow?.close() }
    ])
  )
}

function showMain(): void {
  if (!mainWindow) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function createTray(): void {
  tray = new Tray(icons.idle())
  tray.on('click', showMain)
  updateTray()
}

function registerHotkeys(): void {
  globalShortcut.register(HOTKEY_TOGGLE, () => sendControl('toggle'))
  globalShortcut.register(HOTKEY_PAUSE, () => sendControl('pause'))
}

// ---------------------------------------------------------------- capture

let pendingSource: { sourceId: string; audio: boolean } | null = null

function setupCapture(): void {
  const ses = session.defaultSession
  ses.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(['media', 'display-capture', 'fullscreen', 'clipboard-sanitized-write'].includes(permission))
  })
  ses.setDisplayMediaRequestHandler(
    async (_request, callback) => {
      const sel = pendingSource
      pendingSource = null
      try {
        if (!sel) throw new Error('No source selected')
        const sources = await desktopCapturer.getSources({
          types: ['screen', 'window'],
          thumbnailSize: { width: 0, height: 0 }
        })
        const src = sources.find((s) => s.id === sel.sourceId)
        if (!src) throw new Error('Source no longer available')
        // 'loopback' captures what plays through the speakers (Windows only).
        callback(sel.audio ? { video: src, audio: 'loopback' } : { video: src })
      } catch {
        callback({})
      }
    },
    { useSystemPicker: false }
  )
}

async function listSources(): Promise<SourceList> {
  const sources = await desktopCapturer.getSources({
    types: ['screen', 'window'],
    thumbnailSize: { width: 480, height: 270 },
    fetchWindowIcons: true
  })
  const displays = screen.getAllDisplays()
  const primaryId = screen.getPrimaryDisplay().id
  const ownTitles = new Set(['Peeko', ''])
  return {
    sources: sources
      .filter((s) => !(s.id.startsWith('window:') && ownTitles.has(s.name)))
      .map((s) => ({
        id: s.id,
        name: s.name,
        kind: s.id.startsWith('screen:') ? ('screen' as const) : ('window' as const),
        thumbnail: s.thumbnail.isEmpty() ? '' : s.thumbnail.toDataURL(),
        appIcon: s.appIcon && !s.appIcon.isEmpty() ? s.appIcon.toDataURL() : null,
        displayId: s.display_id
      })),
    displays: displays.map((d, i) => ({
      id: String(d.id),
      label: d.label || `Display ${i + 1}`,
      bounds: d.bounds,
      scaleFactor: d.scaleFactor,
      primary: d.id === primaryId
    }))
  }
}

// ---------------------------------------------------------------- recording sessions

interface RecSession {
  file: string
  stream: fs.WriteStream
  error: Error | null
}
const sessions = new Map<string, RecSession>()

function uniqueOutputPath(dir: string, name?: string): string {
  const d = new Date()
  const p = (n: number): string => String(n).padStart(2, '0')
  const base =
    sanitizeFileName(name ?? '') ||
    `Recording ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`
  let file = join(dir, `${base}.mp4`)
  for (let i = 2; fs.existsSync(file); i++) file = join(dir, `${base} (${i}).mp4`)
  return file
}

async function closeSession(s: RecSession): Promise<void> {
  if (s.stream.closed) return
  await new Promise<void>((resolve) => s.stream.end(() => resolve()))
}

async function finishRecording(sender: Electron.WebContents, id: string, meta: FinishMeta): Promise<FinishResult> {
  const s = sessions.get(id)
  if (!s) return { ok: false, error: 'Recording session not found.' }
  sessions.delete(id)
  await closeSession(s)
  if (s.error) return { ok: false, error: `Could not write the recording to disk: ${s.error.message}` }
  const size = fs.existsSync(s.file) ? fs.statSync(s.file).size : 0
  if (size === 0) {
    fs.rmSync(s.file, { force: true })
    return { ok: false, error: 'No video data was captured.' }
  }

  const settings = getSettings()
  const output = uniqueOutputPath(settings.saveDir, meta.name)
  try {
    await fs.promises.mkdir(settings.saveDir, { recursive: true })
    await transcodeToMp4(
      s.file,
      output,
      {
        resolution: settings.resolution,
        fps: settings.fps,
        quality: settings.quality,
        hasAudio: meta.hasAudio,
        durationMs: meta.durationMs
      },
      (p) => {
        if (!sender.isDestroyed()) sender.send('rec:progress', p)
      }
    )
    fs.rmSync(s.file, { force: true })
    return { ok: true, item: await describeRecording(output) }
  } catch (err) {
    fs.rmSync(output, { force: true })
    // Keep the raw capture so the user never loses a take.
    const fallback = output.replace(/\.mp4$/i, '.webm')
    try {
      await fs.promises.copyFile(s.file, fallback)
      fs.rmSync(s.file, { force: true })
    } catch {
      return { ok: false, error: (err as Error).message, fallbackPath: s.file }
    }
    return { ok: false, error: (err as Error).message, fallbackPath: fallback }
  }
}

// ---------------------------------------------------------------- IPC

/** Name and version come from package.json (productName / version), the single source of truth. */
function appInfo(): AppInfo {
  let pkg: { description?: string; author?: string | { name?: string } } = {}
  try {
    pkg = JSON.parse(fs.readFileSync(join(app.getAppPath(), 'package.json'), 'utf8'))
  } catch {
    // fall back to what Electron already knows
  }
  return {
    name: app.getName(),
    version: app.getVersion(),
    description: pkg.description ?? '',
    author: typeof pkg.author === 'string' ? pkg.author : (pkg.author?.name ?? ''),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node
  }
}

function registerIpc(): void {
  ipcMain.handle('app:info', () => appInfo())
  ipcMain.handle('theme:get', () => resolvedTheme())
  ipcMain.handle('app:open-legal', async (_e, doc: LegalDoc) => {
    const allowed: LegalDoc[] = ['EULA', 'PRIVACY_POLICY', 'TERMS_OF_SALE_AND_REFUNDS', 'THIRD_PARTY_NOTICES']
    if (!allowed.includes(doc)) return false
    const dir = app.isPackaged ? join(process.resourcesPath, 'legal') : join(app.getAppPath(), 'resources', 'legal')
    const file = join(dir, `${doc}.txt`)
    if (!fs.existsSync(file)) return false
    return (await shell.openPath(file)) === ''
  })
  ipcMain.handle('theme:set', (_e, theme: ThemeSetting) => {
    const t: ThemeSetting = theme === 'light' || theme === 'dark' ? theme : 'system'
    updateSettings({ theme: t })
    nativeTheme.themeSource = t
    applyThemeToWindows()
    return resolvedTheme()
  })
  ipcMain.handle('sources:list', () => listSources())
  ipcMain.handle('capture:select', (_e, sourceId: string, audio: boolean) => {
    pendingSource = { sourceId, audio }
  })

  ipcMain.handle('settings:get', () => getSettings())
  ipcMain.handle('settings:update', (_e, patch) => updateSettings(patch))
  ipcMain.handle('settings:choose-dir', async () => {
    const res = await dialog.showOpenDialog(mainWindow!, {
      title: 'Choose where to save recordings',
      defaultPath: getSettings().saveDir,
      properties: ['openDirectory', 'createDirectory']
    })
    if (res.canceled || !res.filePaths[0]) return null
    updateSettings({ saveDir: res.filePaths[0] })
    return res.filePaths[0]
  })

  ipcMain.handle('rec:begin', () => {
    const id = randomUUID()
    const file = join(app.getPath('temp'), `peeko-${id}.webm`)
    const stream = fs.createWriteStream(file)
    const s: RecSession = { file, stream, error: null }
    stream.on('error', (err) => (s.error = err))
    sessions.set(id, s)
    return id
  })
  ipcMain.on('rec:chunk', (_e, id: string, data: Uint8Array) => {
    const s = sessions.get(id)
    if (s && !s.error) s.stream.write(Buffer.from(data.buffer, data.byteOffset, data.byteLength))
  })
  ipcMain.handle('rec:finish', (e, id: string, meta: FinishMeta) => finishRecording(e.sender, id, meta))
  ipcMain.handle('rec:cancel', async (_e, id: string) => {
    const s = sessions.get(id)
    if (!s) return
    sessions.delete(id)
    await closeSession(s)
    fs.rmSync(s.file, { force: true })
  })

  ipcMain.handle('session:start', (_e, opts: SessionOptions) => {
    const settings = getSettings()
    let clicksActive = false
    if (opts?.trackClicks && mainWindow) {
      clicksActive = startClickTracking(opts, mainWindow, () =>
        barWindow && barWindow.isVisible() ? barWindow.getBounds() : null
      )
    }
    if (!barWindow) barWindow = createBarWindow()
    const bar = barWindow
    const show = (): void => {
      bar.showInactive()
      bar.webContents.send('rec:state', recState)
    }
    if (bar.webContents.isLoading()) bar.webContents.once('did-finish-load', show)
    else show()
    if (mainWindow) {
      mainWindow.setContentProtection(settings.hideAppFromCapture)
      if (settings.minimizeOnRecord) mainWindow.minimize()
    }
    return { clicksActive }
  })
  ipcMain.handle('session:end', () => {
    stopClickTracking()
    barWindow?.hide()
    if (mainWindow) {
      mainWindow.setContentProtection(false)
      showMain()
    }
  })

  ipcMain.on('rec:state', (_e, state: RecState) => {
    const prev = recState.status
    recState = state
    barWindow?.webContents.send('rec:state', state)
    if (prev !== state.status) updateTray()
    if (quitAfterSave && state.status === 'idle' && prev !== 'idle') {
      setImmediate(() => mainWindow?.close())
    }
  })
  ipcMain.on('control', (_e, action: ControlAction) => sendControl(action))

  ipcMain.handle('library:list', () => listRecordings())
  ipcMain.handle('library:rename', (_e, file: string, name: string) => renameRecording(file, name))
  ipcMain.handle('library:delete', (_e, file: string) => deleteRecording(file))
  ipcMain.handle('library:show', (_e, file: string) => showInFolder(file))
  ipcMain.handle('library:open', (_e, file: string) => openFile(file))
  ipcMain.handle('library:open-dir', async () => {
    const dir = getSettings().saveDir
    await fs.promises.mkdir(dir, { recursive: true })
    await shell.openPath(dir)
  })
}

// ---------------------------------------------------------------- lifecycle

app.on('second-instance', showMain)

app.whenReady().then(() => {
  Menu.setApplicationMenu(null)
  nativeTheme.themeSource = getSettings().theme ?? 'system'
  // Follow Windows when the user picked "System".
  nativeTheme.on('updated', applyThemeToWindows)
  handleMediaProtocol()
  setupCapture()
  registerIpc()
  createMainWindow()
  createTray()
  registerHotkeys()
})

app.on('before-quit', () => {
  isQuitting = true
})

app.on('window-all-closed', () => {
  if (isQuitting || process.platform !== 'darwin') app.quit()
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
  stopClickTracking()
  for (const s of sessions.values()) {
    s.stream.destroy()
    fs.rmSync(s.file, { force: true })
  }
})
