import { Eye } from 'lucide-react'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { ALL_DISPLAYS_ID, type AppSettings, type CaptureSource, type DisplayInfo } from '../../../shared/types'
import { containRect, drawClicks, drawWebcam, type ActiveClick, type Rect } from '../lib/overlay'

interface Props {
  settings: AppSettings
  sources: CaptureSource[]
  displays: DisplayInfo[]
  selectedId: string
  webcam: MediaStream | null
}

interface Tile {
  img: HTMLImageElement
  /** Normalised placement within the preview frame. */
  area: Rect
}

/**
 * Live "what will be recorded" preview: the selected source's thumbnail with
 * the real webcam overlay and click highlights, drawn by the same code the
 * recorder uses. Click it to try the highlight effect.
 */
export default function LayoutPreview({ settings, sources, displays, selectedId, webcam }: Props): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const clicks = useRef<ActiveClick[]>([])
  const frame = useRef<Rect>({ x: 0, y: 0, w: 1, h: 1 })
  const settingsRef = useRef(settings)
  settingsRef.current = settings

  // Thumbnails laid out like the captured area.
  const { tiles, aspect } = useMemo((): { tiles: Tile[]; aspect: number } => {
    const load = (src: string): HTMLImageElement => {
      const img = new Image()
      img.src = src
      return img
    }
    if (selectedId === ALL_DISPLAYS_ID) {
      const screens = sources.filter((s) => s.kind === 'screen')
      const placed = screens.map((s, i) => ({ s, d: displays.find((d) => d.id === s.displayId) ?? displays[i] })).filter((x) => x.d)
      if (placed.length) {
        const minX = Math.min(...placed.map((p) => p.d.bounds.x))
        const minY = Math.min(...placed.map((p) => p.d.bounds.y))
        const uw = Math.max(...placed.map((p) => p.d.bounds.x + p.d.bounds.width)) - minX
        const uh = Math.max(...placed.map((p) => p.d.bounds.y + p.d.bounds.height)) - minY
        return {
          aspect: uw / uh,
          tiles: placed.map(({ s, d }) => ({
            img: load(s.thumbnail),
            area: { x: (d.bounds.x - minX) / uw, y: (d.bounds.y - minY) / uh, w: d.bounds.width / uw, h: d.bounds.height / uh }
          }))
        }
      }
    }
    const src = sources.find((s) => s.id === selectedId)
    return { aspect: 16 / 9, tiles: src?.thumbnail ? [{ img: load(src.thumbnail), area: { x: 0, y: 0, w: 1, h: 1 } }] : [] }
  }, [selectedId, sources, displays])

  const camVideo = useMemo(() => {
    const v = document.createElement('video')
    v.muted = true
    v.playsInline = true
    return v
  }, [])
  useEffect(() => {
    camVideo.srcObject = webcam
    if (webcam) void camVideo.play().catch(() => undefined)
  }, [webcam, camVideo])

  useEffect(() => {
    let raf = 0
    const render = (): void => {
      raf = requestAnimationFrame(render)
      const canvas = canvasRef.current
      if (!canvas) return
      const dpr = window.devicePixelRatio || 1
      const cw = Math.round(canvas.clientWidth * dpr)
      const ch = Math.round(canvas.clientHeight * dpr)
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw
        canvas.height = ch
      }
      const ctx = canvas.getContext('2d')!
      ctx.clearRect(0, 0, cw, ch)
      const s = settingsRef.current

      // The recorded frame, letterboxed into the preview.
      const single = tiles.length === 1 ? tiles[0].img : null
      const srcAspect = single && single.naturalWidth ? single.naturalWidth / single.naturalHeight : aspect
      const f = containRect(srcAspect * 1000, 1000, { x: 0, y: 0, w: cw, h: ch })
      frame.current = { x: f.x / cw, y: f.y / ch, w: f.w / cw, h: f.h / ch }
      ctx.fillStyle = '#05060a'
      ctx.fillRect(f.x, f.y, f.w, f.h)
      for (const t of tiles) {
        if (t.img.complete && t.img.naturalWidth) {
          ctx.drawImage(t.img, f.x + t.area.x * f.w, f.y + t.area.y * f.h, t.area.w * f.w, t.area.h * f.h)
        }
      }
      if (s.clickEnabled) clicks.current = drawClicks(ctx, clicks.current, performance.now(), f, s)
      if (s.webcamEnabled && webcam) {
        ctx.save()
        ctx.translate(f.x, f.y)
        drawWebcam(ctx, camVideo, f.w, f.h, s)
        ctx.restore()
      }
    }
    raf = requestAnimationFrame(render)
    return () => cancelAnimationFrame(raf)
  }, [tiles, aspect, webcam, camVideo])

  const tryClick = (e: React.PointerEvent<HTMLCanvasElement>): void => {
    if (!settings.clickEnabled) return
    const button = e.button === 2 ? 'right' : e.button === 0 ? 'left' : null
    if (!button || (button === 'left' ? !settings.clickLeft : !settings.clickRight)) return
    const rect = e.currentTarget.getBoundingClientRect()
    const fr = frame.current
    const x = ((e.clientX - rect.left) / rect.width - fr.x) / fr.w
    const y = ((e.clientY - rect.top) / rect.height - fr.y) / fr.h
    if (x < 0 || x > 1 || y < 0 || y > 1) return
    clicks.current.push({ x, y, button, t: performance.now() })
  }

  return (
    <section className="layout-preview">
      <header>
        <h3>
          <Eye size={15} /> Live preview
        </h3>
        <span className="hint flush">
          {settings.clickEnabled ? 'Click the preview to try the highlight (right-click too).' : 'This is how your video will look.'}
        </span>
      </header>
      <canvas
        ref={canvasRef}
        className={settings.clickEnabled ? 'clickable' : ''}
        onPointerDown={tryClick}
        onContextMenu={(e) => e.preventDefault()}
        aria-label="Recording layout preview"
      />
    </section>
  )
}
