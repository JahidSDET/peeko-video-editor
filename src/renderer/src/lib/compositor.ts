import type { AppSettings, ClickEvent } from '../../../shared/types'
import { containRect, drawClicks, drawWebcam, type ActiveClick, type Rect } from './overlay'

/** One screen video and where it sits, as a fraction of the canvas. */
export interface BasePart {
  video: HTMLVideoElement
  /** Normalised placement (0–1). A single source uses {0,0,1,1}. */
  area: Rect
}

/**
 * Draws the captured screen(s), the webcam overlay and click highlights onto a
 * canvas at the recording frame rate. Everything lands in one video track, so
 * the overlays are part of the final file and stay in sync with the screen.
 */
export class Compositor {
  readonly track: MediaStreamTrack
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  private timer: number
  private webcam: HTMLVideoElement | null = null
  private clicks: ActiveClick[] = []
  /** Region the click coordinates refer to, refreshed every frame. */
  private clickArea: Rect

  constructor(
    private readonly parts: BasePart[],
    width: number,
    height: number,
    fps: number,
    private readonly settings: AppSettings
  ) {
    this.canvas = document.createElement('canvas')
    this.canvas.width = width
    this.canvas.height = height
    this.ctx = this.canvas.getContext('2d', { alpha: false, desynchronized: true })!
    this.ctx.imageSmoothingQuality = 'high'
    this.clickArea = { x: 0, y: 0, w: width, h: height }

    // captureStream(0) + requestFrame(): one encoded frame per draw, no duplicates.
    const stream = this.canvas.captureStream(0)
    this.track = stream.getVideoTracks()[0]
    this.track.contentHint = 'detail'
    this.draw()
    // setInterval (not rAF) so drawing continues while the window is minimized.
    this.timer = window.setInterval(() => this.draw(), 1000 / fps)
  }

  setWebcam(video: HTMLVideoElement | null): void {
    this.webcam = video
  }

  addClick(click: ClickEvent): void {
    this.clicks.push({ ...click, t: performance.now() })
    if (this.clicks.length > 40) this.clicks.shift()
  }

  private draw(): void {
    const { ctx, canvas } = this
    const W = canvas.width
    const H = canvas.height
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, W, H)

    if (this.parts.length === 1) {
      // Single source: letterbox so a resized window never stretches.
      const { video } = this.parts[0]
      const r = containRect(video.videoWidth, video.videoHeight, { x: 0, y: 0, w: W, h: H })
      if (video.readyState >= 2) ctx.drawImage(video, r.x, r.y, r.w, r.h)
      this.clickArea = r
    } else {
      for (const { video, area } of this.parts) {
        if (video.readyState >= 2) ctx.drawImage(video, area.x * W, area.y * H, area.w * W, area.h * H)
      }
      this.clickArea = { x: 0, y: 0, w: W, h: H }
    }

    if (this.settings.clickEnabled && this.clicks.length) {
      this.clicks = drawClicks(ctx, this.clicks, performance.now(), this.clickArea, this.settings)
    }
    if (this.webcam) drawWebcam(ctx, this.webcam, W, H, this.settings)
    ;(this.track as CanvasCaptureMediaStreamTrack).requestFrame?.()
  }

  stop(): void {
    window.clearInterval(this.timer)
    this.track.stop()
    this.webcam = null
    this.clicks = []
  }
}
