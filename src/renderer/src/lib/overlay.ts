import type { AppSettings, ClickEvent, EffectSize } from '../../../shared/types'

// Pure drawing helpers shared by the recording compositor and the live preview,
// so what you see before recording is exactly what ends up in the video.

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export type WebcamSettings = Pick<
  AppSettings,
  'webcamPosition' | 'webcamShape' | 'webcamSize' | 'webcamBorder' | 'webcamBackdrop'
>
export type ClickSettings = Pick<
  AppSettings,
  'clickColor' | 'clickSize' | 'clickDuration' | 'clickStyle' | 'clickLeft' | 'clickRight'
>

/** Webcam height as a share of the frame (on a 16:9 basis). */
const WEBCAM_SIZE: Record<EffectSize, number> = { small: 0.22, medium: 0.3, large: 0.4 }
/** Click highlight radius as a share of the frame's shorter side. */
const CLICK_RADIUS: Record<EffectSize, number> = { small: 0.03, medium: 0.045, large: 0.065 }

/** Fit src inside dst without distortion (letterbox). */
export function containRect(srcW: number, srcH: number, dst: Rect): Rect {
  if (!srcW || !srcH) return dst
  const k = Math.min(dst.w / srcW, dst.h / srcH)
  const w = srcW * k
  const h = srcH * k
  return { x: dst.x + (dst.w - w) / 2, y: dst.y + (dst.h - h) / 2, w, h }
}

/** Crop src so it fills dst without distortion (centre crop). */
function coverCrop(srcW: number, srcH: number, dstW: number, dstH: number): Rect {
  const k = Math.max(dstW / srcW, dstH / srcH)
  const w = dstW / k
  const h = dstH / k
  return { x: (srcW - w) / 2, y: (srcH - h) / 2, w, h }
}

/** Where the webcam sits inside a frame of the given size. */
export function webcamBox(frameW: number, frameH: number, camAspect: number, s: WebcamSettings): Rect & { radius: number } {
  // Base on a 16:9 area so ultrawide and portrait captures still get a sensible size.
  const base = Math.min(frameH, (frameW * 9) / 16)
  let h = base * WEBCAM_SIZE[s.webcamSize]
  let w = s.webcamShape === 'circle' ? h : h * (camAspect || 16 / 9)
  const maxW = frameW * 0.45
  if (w > maxW) {
    h *= maxW / w
    w = maxW
  }
  const margin = base * 0.035
  const x = s.webcamPosition.endsWith('left') ? margin : frameW - margin - w
  const y = s.webcamPosition.startsWith('top') ? margin : frameH - margin - h
  const radius = s.webcamShape === 'circle' ? h / 2 : s.webcamShape === 'rounded' ? Math.min(w, h) * 0.16 : 0
  return { x, y, w, h, radius }
}

function shapePath(ctx: CanvasRenderingContext2D, r: Rect, radius: number): void {
  ctx.beginPath()
  if (radius >= Math.min(r.w, r.h) / 2 - 0.5) ctx.ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2, 0, 0, Math.PI * 2)
  else if (radius > 0) ctx.roundRect(r.x, r.y, r.w, r.h, radius)
  else ctx.rect(r.x, r.y, r.w, r.h)
}

export function drawWebcam(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  frameW: number,
  frameH: number,
  s: WebcamSettings
): void {
  const vw = video.videoWidth
  const vh = video.videoHeight
  if (!vw || !vh || video.readyState < 2) return
  const box = webcamBox(frameW, frameH, vw / vh, s)
  const base = Math.min(frameH, (frameW * 9) / 16)

  ctx.save()
  // Backdrop: a soft shadow and/or a plate behind the camera.
  if (s.webcamBackdrop !== 'none') {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
    ctx.shadowBlur = base * 0.03
    ctx.shadowOffsetY = base * 0.008
    if (s.webcamBackdrop === 'shadow') {
      ctx.fillStyle = '#000'
      shapePath(ctx, box, box.radius)
      ctx.fill()
    } else {
      const pad = base * 0.014
      const plate = { x: box.x - pad, y: box.y - pad, w: box.w + pad * 2, h: box.h + pad * 2 }
      if (s.webcamBackdrop === 'peeko') {
        const g = ctx.createLinearGradient(plate.x, plate.y, plate.x + plate.w, plate.y + plate.h)
        g.addColorStop(0, '#FF8A7A')
        g.addColorStop(0.55, '#FF5C8A')
        g.addColorStop(1, '#7C6CFF')
        ctx.fillStyle = g
      } else {
        ctx.fillStyle = s.webcamBackdrop === 'dark' ? '#15171d' : '#f4f5f8'
      }
      shapePath(ctx, plate, box.radius ? box.radius + pad : 0)
      ctx.fill()
    }
  }
  ctx.restore()

  // Camera image, centre-cropped into the shape: never stretched.
  ctx.save()
  shapePath(ctx, box, box.radius)
  ctx.clip()
  const crop = coverCrop(vw, vh, box.w, box.h)
  ctx.drawImage(video, crop.x, crop.y, crop.w, crop.h, box.x, box.y, box.w, box.h)
  ctx.restore()

  if (s.webcamBorder) {
    ctx.save()
    const lw = Math.max(2, base * 0.006)
    ctx.lineWidth = lw
    ctx.strokeStyle = s.webcamBackdrop === 'light' ? 'rgba(20, 22, 30, 0.85)' : 'rgba(255, 255, 255, 0.95)'
    const inset = { x: box.x + lw / 2, y: box.y + lw / 2, w: box.w - lw, h: box.h - lw }
    shapePath(ctx, inset, Math.max(0, box.radius - lw / 2))
    ctx.stroke()
    ctx.restore()
  }
}

// ------------------------------------------------------------ click highlights

export interface ActiveClick extends ClickEvent {
  /** performance.now() when the click arrived. */
  t: number
}

function rgba(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  const n = m ? parseInt(m[1], 16) : 0xffd43b
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, Math.min(1, alpha))})`
}

const easeOut = (p: number): number => 1 - Math.pow(1 - p, 3)

/**
 * Draws every active click inside `area` (the part of the frame the click
 * coordinates refer to) and returns the clicks that are still animating.
 */
export function drawClicks(
  ctx: CanvasRenderingContext2D,
  clicks: ActiveClick[],
  now: number,
  area: Rect,
  s: ClickSettings
): ActiveClick[] {
  if (clicks.length === 0) return clicks
  const alive: ActiveClick[] = []
  const r = Math.min(area.w, area.h) * CLICK_RADIUS[s.clickSize]
  ctx.save()
  for (const c of clicks) {
    const p = (now - c.t) / s.clickDuration
    if (p >= 1) continue
    alive.push(c)
    if (p < 0) continue
    const cx = area.x + c.x * area.w
    const cy = area.y + c.y * area.h
    const fade = 1 - p
    // Right clicks get a dashed ring so viewers can tell them apart.
    ctx.setLineDash(c.button === 'right' ? [r * 0.28, r * 0.2] : [])

    const ring = (progress: number, alphaScale: number): void => {
      if (progress <= 0 || progress >= 1) return
      const e = easeOut(progress)
      ctx.beginPath()
      ctx.arc(cx, cy, r * (0.25 + 0.75 * e), 0, Math.PI * 2)
      ctx.lineWidth = Math.max(2, r * 0.16 * (1 - 0.5 * progress))
      ctx.strokeStyle = rgba(s.clickColor, (1 - progress) * alphaScale)
      ctx.stroke()
    }

    if (s.clickStyle === 'pulse') {
      const e = easeOut(p)
      ctx.beginPath()
      ctx.arc(cx, cy, r * (0.35 + 0.65 * e), 0, Math.PI * 2)
      ctx.fillStyle = rgba(s.clickColor, 0.42 * fade)
      ctx.fill()
      ring(p, 0.9)
    } else if (s.clickStyle === 'double') {
      ring(p, 1)
      ring((now - c.t - s.clickDuration * 0.28) / (s.clickDuration * 0.72), 0.8)
    } else {
      ring(p, 1)
    }
    // A small solid dot marks the exact click point at the start.
    if (p < 0.45) {
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.arc(cx, cy, r * 0.16, 0, Math.PI * 2)
      ctx.fillStyle = rgba(s.clickColor, 0.85 * (1 - p / 0.45))
      ctx.fill()
    }
  }
  ctx.restore()
  return alive
}
