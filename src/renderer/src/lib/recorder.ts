import {
  ALL_DISPLAYS_ID,
  type ClickEvent,
  IDLE_STATE,
  RESOLUTION_HEIGHT,
  type AppSettings,
  type CaptureSource,
  type DisplayInfo,
  type FinishResult,
  type RecState
} from '../../../shared/types'
import { Compositor, type BasePart } from './compositor'

export interface StartOptions {
  sourceId: string
  sources: CaptureSource[]
  displays: DisplayInfo[]
  settings: AppSettings
  /** Optional file name for the finished video. */
  name?: string
}

const MIME_CANDIDATES = [
  'video/webm;codecs=h264,opus', // usually hardware encoded: lowest CPU
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm'
]

function pickMimeType(): string {
  return MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m)) ?? ''
}

/** Generous bitrate for the intermediate file; FFmpeg sets the final quality. */
function captureBitrate(s: AppSettings): number {
  const h = RESOLUTION_HEIGHT[s.resolution]
  const pixels = ((h * 16) / 9) * h
  return Math.round(Math.min(40e6, Math.max(6e6, pixels * s.fps * 0.15)))
}

export function webcamConstraints(deviceId: string, fps: number): MediaTrackConstraints {
  return {
    deviceId: deviceId ? { exact: deviceId } : undefined,
    width: { ideal: 1280 },
    height: { ideal: 720 },
    frameRate: { ideal: fps, max: 60 }
  }
}

/** The output resolution box (16:9) the canvas never needs to exceed. */
function targetBox(s: AppSettings): { w: number; h: number } {
  const h = RESOLUTION_HEIGHT[s.resolution]
  return { w: Math.round((h * 16) / 9), h }
}

/** Scale (w, h) down to fit the box, keeping aspect ratio and even dimensions. */
function fitInside(w: number, h: number, box: { w: number; h: number }): { w: number; h: number } {
  const k = Math.min(1, box.w / w, box.h / h)
  const even = (n: number): number => Math.max(2, Math.round((n * k) / 2) * 2)
  return { w: even(w), h: even(h) }
}

export function micConstraints(deviceId: string): MediaTrackConstraints {
  return {
    deviceId: deviceId ? { exact: deviceId } : undefined,
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: false,
    channelCount: { ideal: 2 }
  }
}

/** RMS of an analyser's waveform mapped from -60..0 dBFS to 0..1. */
export function readLevel(analyser: AnalyserNode, buf: Float32Array<ArrayBuffer>): number {
  analyser.getFloatTimeDomainData(buf)
  let sum = 0
  for (const v of buf) sum += v * v
  const rms = Math.sqrt(sum / buf.length)
  const db = 20 * Math.log10(rms || 1e-8)
  return Math.min(1, Math.max(0, (db + 60) / 60))
}

function describeError(err: unknown, stage: string): Error {
  const e = err as DOMException
  if (e?.name === 'NotAllowedError') return new Error(`${stage}: permission was denied.`)
  if (e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError')
    return new Error(`${stage}: the selected device or source was not found.`)
  if (e?.name === 'NotReadableError') return new Error(`${stage}: the device is in use by another application.`)
  return new Error(`${stage}: ${e?.message || String(err)}`)
}

type Listener = (state: RecState) => void
type FinishListener = (result: FinishResult) => void
type WarningListener = (message: string) => void

/**
 * Owns the whole capture pipeline: display + loopback streams, microphone,
 * Web Audio mixing, MediaRecorder and chunk streaming to the main process.
 * Audio and video go through a single MediaRecorder, so they share one clock.
 */
class RecorderEngine {
  private state: RecState = { ...IDLE_STATE }
  private listeners = new Set<Listener>()
  private finishListeners = new Set<FinishListener>()
  private warningListeners = new Set<WarningListener>()
  private compositor: Compositor | null = null
  private offClick: (() => void) | null = null

  private streams: MediaStream[] = []
  private extraTracks: MediaStreamTrack[] = []
  private videoEls: HTMLVideoElement[] = []
  private audioCtx: AudioContext | null = null
  private micGain: GainNode | null = null
  private analyser: AnalyserNode | null = null
  private levelBuf: Float32Array<ArrayBuffer> = new Float32Array(1024)
  private recorder: MediaRecorder | null = null
  private sessionId: string | null = null
  private writes: Promise<void> = Promise.resolve()
  private hasAudio = false
  private name = ''
  private segmentStart = 0
  private accumulated = 0
  private ticker: number | null = null
  private cancelCountdown: (() => void) | null = null

  getState(): RecState {
    return this.state
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn)
    fn(this.state)
    return () => this.listeners.delete(fn)
  }

  /** Non-fatal problems (webcam lost, click hook unavailable) the user should know about. */
  onWarning(fn: WarningListener): () => void {
    this.warningListeners.add(fn)
    return () => this.warningListeners.delete(fn)
  }

  private warn(message: string): void {
    for (const fn of this.warningListeners) fn(message)
  }

  onFinished(fn: FinishListener): () => void {
    this.finishListeners.add(fn)
    return () => this.finishListeners.delete(fn)
  }

  private set(patch: Partial<RecState>): void {
    this.state = { ...this.state, ...patch }
    for (const fn of this.listeners) fn(this.state)
    window.api.sendState(this.state)
  }

  setMicVolume(percent: number): void {
    if (this.micGain && this.audioCtx) this.micGain.gain.setTargetAtTime(percent / 100, this.audioCtx.currentTime, 0.02)
  }

  private elapsed(): number {
    return this.accumulated + (this.state.status === 'recording' ? performance.now() - this.segmentStart : 0)
  }

  // ------------------------------------------------------------ start

  async start(o: StartOptions): Promise<void> {
    if (this.state.status !== 'idle') return
    this.set({ ...IDLE_STATE, status: 'preparing' })
    this.name = o.name?.trim() ?? ''
    try {
      const videoTrack = await this.acquireVideo(o)
      const audioTrack = await this.buildAudio(o)
      const stream = new MediaStream(audioTrack ? [videoTrack, audioTrack] : [videoTrack])

      const recorder = new MediaRecorder(stream, {
        mimeType: pickMimeType(),
        videoBitsPerSecond: captureBitrate(o.settings),
        audioBitsPerSecond: 192_000
      })
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) this.enqueue(e.data)
      }
      this.recorder = recorder
      // If the captured window closes or a monitor is unplugged, save what we have.
      videoTrack.addEventListener('ended', () => void this.stop())

      this.sessionId = await window.api.recBegin()
      this.ticker = window.setInterval(() => this.tick(), 100)

      const s = o.settings
      const trackClicks = s.clickEnabled && (s.clickLeft || s.clickRight) && this.compositor !== null
      if (trackClicks) {
        this.offClick = window.api.onClick((c: ClickEvent) => {
          if (this.state.status !== 'recording') return
          if (c.button === 'left' ? !s.clickLeft : !s.clickRight) return
          this.compositor?.addClick(c)
        })
      }
      const displayId = o.sources.find((x) => x.id === o.sourceId)?.displayId ?? ''
      const session = await window.api.sessionStart({ sourceId: o.sourceId, displayId, trackClicks })
      if (trackClicks && !session.clicksActive) {
        this.warn('Mouse click highlighting is unavailable on this system. Recording continues without it.')
      }

      if (o.settings.countdown > 0 && !(await this.countdown(o.settings.countdown))) {
        await this.abort()
        return
      }
      recorder.start(1000)
      this.accumulated = 0
      this.segmentStart = performance.now()
      this.set({ status: 'recording', countdown: 0, elapsedMs: 0 })
    } catch (err) {
      await this.abort()
      throw err
    }
  }

  private async grab(sourceId: string, audio: boolean, fps: number): Promise<MediaStream> {
    await window.api.selectSource(sourceId, audio)
    try {
      const ms = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: fps, max: fps } },
        audio
      })
      this.streams.push(ms)
      return ms
    } catch (err) {
      throw describeError(err, 'Screen capture failed')
    }
  }

  /** Wraps a stream in a playing, muted <video> once its size is known. */
  private async videoFor(ms: MediaStream): Promise<HTMLVideoElement> {
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.srcObject = new MediaStream(ms.getVideoTracks())
    await video.play()
    for (let i = 0; i < 50 && !video.videoWidth; i++) await new Promise((r) => setTimeout(r, 20))
    this.videoEls.push(video)
    return video
  }

  private async acquireVideo(o: StartOptions): Promise<MediaStreamTrack> {
    const { fps, systemAudioEnabled, webcamEnabled, clickEnabled } = o.settings
    const multi = o.sourceId === ALL_DISPLAYS_ID

    if (!multi && !webcamEnabled && !clickEnabled) {
      // Plain recording: hand the screen track straight to MediaRecorder.
      const ms = await this.grab(o.sourceId, systemAudioEnabled, fps)
      const track = ms.getVideoTracks()[0]
      if (!track) throw new Error('Screen capture failed: no video track was returned.')
      track.contentHint = 'detail' // favour sharp text over smooth motion
      return track
    }

    // Overlays or several monitors: compose every frame on a canvas.
    const box = targetBox(o.settings)
    const parts: BasePart[] = []
    let size: { w: number; h: number }
    if (!multi) {
      const ms = await this.grab(o.sourceId, systemAudioEnabled, fps)
      const screenTrack = ms.getVideoTracks()[0]
      if (!screenTrack) throw new Error('Screen capture failed: no video track was returned.')
      const video = await this.videoFor(ms)
      parts.push({ video, area: { x: 0, y: 0, w: 1, h: 1 } })
      size = fitInside(video.videoWidth || box.w, video.videoHeight || box.h, box)
      // If the captured window closes, save what we have.
      screenTrack.addEventListener('ended', () => void this.stop())
    } else {
      // Every monitor laid out the way Windows arranges them.
      const screens = o.sources.filter((s) => s.kind === 'screen')
      const placed: { video: HTMLVideoElement; d: DisplayInfo }[] = []
      for (const [i, s] of screens.entries()) {
        const ms = await this.grab(s.id, systemAudioEnabled && i === 0, fps)
        const video = await this.videoFor(ms)
        placed.push({ video, d: o.displays.find((d) => d.id === s.displayId) ?? o.displays[i] ?? o.displays[0] })
      }
      const minX = Math.min(...placed.map((p) => p.d.bounds.x))
      const minY = Math.min(...placed.map((p) => p.d.bounds.y))
      const maxX = Math.max(...placed.map((p) => p.d.bounds.x + p.d.bounds.width))
      const maxY = Math.max(...placed.map((p) => p.d.bounds.y + p.d.bounds.height))
      const uw = maxX - minX
      const uh = maxY - minY
      for (const { video, d } of placed) {
        parts.push({
          video,
          area: { x: (d.bounds.x - minX) / uw, y: (d.bounds.y - minY) / uh, w: d.bounds.width / uw, h: d.bounds.height / uh }
        })
      }
      const scale = Math.max(...placed.map((p) => p.d.scaleFactor))
      size = fitInside(uw * scale, uh * scale, box)
    }

    const comp = new Compositor(parts, size.w, size.h, fps, o.settings)
    this.compositor = comp
    if (webcamEnabled) await this.attachWebcam(comp, o.settings)
    return comp.track
  }

  /** The webcam is optional: any failure leaves the screen recording running. */
  private async attachWebcam(comp: Compositor, s: AppSettings): Promise<void> {
    try {
      const cam = await navigator.mediaDevices.getUserMedia({ video: webcamConstraints(s.webcamDeviceId, s.fps), audio: false })
      this.streams.push(cam)
      const video = await this.videoFor(cam)
      comp.setWebcam(video)
      cam.getVideoTracks()[0]?.addEventListener('ended', () => {
        comp.setWebcam(null)
        this.warn('Webcam disconnected. The screen recording continues without it.')
      })
    } catch (err) {
      this.warn(`${describeError(err, 'Webcam').message} Recording continues without the webcam.`)
    }
  }

  private async buildAudio(o: StartOptions): Promise<MediaStreamTrack | null> {
    const systemTracks = this.streams.flatMap((s) => s.getAudioTracks())
    const { micEnabled, micDeviceId, micVolume } = o.settings
    if (!micEnabled && systemTracks.length === 0) {
      this.hasAudio = false
      return null
    }
    const ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' })
    this.audioCtx = ctx
    const dest = ctx.createMediaStreamDestination()

    if (systemTracks.length > 0) {
      ctx.createMediaStreamSource(new MediaStream(systemTracks)).connect(dest)
    }
    if (micEnabled) {
      let mic: MediaStream
      try {
        mic = await navigator.mediaDevices.getUserMedia({ audio: micConstraints(micDeviceId) })
      } catch (err) {
        throw describeError(err, 'Microphone')
      }
      this.streams.push(mic)
      const src = ctx.createMediaStreamSource(mic)
      const gain = ctx.createGain()
      gain.gain.value = micVolume / 100
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 1024
      src.connect(gain)
      gain.connect(dest)
      gain.connect(analyser)
      this.micGain = gain
      this.analyser = analyser
    }
    await ctx.resume()
    this.hasAudio = true
    const track = dest.stream.getAudioTracks()[0]
    this.extraTracks.push(track)
    return track
  }

  private countdown(seconds: number): Promise<boolean> {
    return new Promise((resolve) => {
      let left = seconds
      this.set({ status: 'countdown', countdown: left })
      const timer = window.setInterval(() => {
        left -= 1
        if (left <= 0) {
          window.clearInterval(timer)
          this.cancelCountdown = null
          resolve(true)
        } else {
          this.set({ countdown: left })
        }
      }, 1000)
      this.cancelCountdown = () => {
        window.clearInterval(timer)
        this.cancelCountdown = null
        resolve(false)
      }
    })
  }

  private tick(): void {
    const micLevel = this.analyser ? readLevel(this.analyser, this.levelBuf) : 0
    this.set({ micLevel, elapsedMs: this.state.status === 'countdown' ? 0 : this.elapsed() })
  }

  private enqueue(blob: Blob): void {
    const id = this.sessionId
    if (!id) return
    // Serialise so chunks reach the file in recording order.
    this.writes = this.writes.then(async () => {
      const buf = new Uint8Array(await blob.arrayBuffer())
      window.api.recChunk(id, buf)
    })
  }

  // ------------------------------------------------------------ controls

  togglePause(): void {
    if (!this.recorder) return
    if (this.state.status === 'recording') {
      this.recorder.pause()
      this.accumulated += performance.now() - this.segmentStart
      this.set({ status: 'paused', elapsedMs: this.accumulated })
    } else if (this.state.status === 'paused') {
      this.recorder.resume()
      this.segmentStart = performance.now()
      this.set({ status: 'recording' })
    }
  }

  cancel(): void {
    this.cancelCountdown?.()
  }

  async stop(): Promise<void> {
    const { status } = this.state
    if (status === 'countdown') {
      this.cancel()
      return
    }
    if ((status !== 'recording' && status !== 'paused') || !this.recorder) return
    const durationMs = this.elapsed()
    const recorder = this.recorder
    const id = this.sessionId!
    this.set({ status: 'saving', saveProgress: 0, elapsedMs: durationMs, micLevel: 0 })
    if (this.ticker) window.clearInterval(this.ticker)
    this.ticker = null

    if (recorder.state !== 'inactive') {
      await new Promise<void>((resolve) => {
        recorder.addEventListener('stop', () => resolve(), { once: true })
        recorder.stop()
      })
    }
    await this.writes
    this.releaseMedia()
    await window.api.sessionEnd()

    const off = window.api.onSaveProgress((p) => this.set({ saveProgress: p }))
    let result: FinishResult
    try {
      result = await window.api.recFinish(id, { durationMs, hasAudio: this.hasAudio, name: this.name || undefined })
    } catch (err) {
      result = { ok: false, error: (err as Error).message }
    } finally {
      off()
      this.sessionId = null
      this.recorder = null
      this.set({ ...IDLE_STATE })
    }
    for (const fn of this.finishListeners) fn(result)
  }

  private releaseMedia(): void {
    this.offClick?.()
    this.offClick = null
    this.compositor?.stop()
    this.compositor = null
    for (const s of this.streams) s.getTracks().forEach((t) => t.stop())
    for (const t of this.extraTracks) t.stop()
    for (const v of this.videoEls) v.srcObject = null
    this.streams = []
    this.extraTracks = []
    this.videoEls = []
    void this.audioCtx?.close()
    this.audioCtx = null
    this.micGain = null
    this.analyser = null
  }

  private async abort(): Promise<void> {
    if (this.ticker) window.clearInterval(this.ticker)
    this.ticker = null
    if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop()
    this.recorder = null
    this.releaseMedia()
    if (this.sessionId) await window.api.recCancel(this.sessionId)
    this.sessionId = null
    await window.api.sessionEnd()
    this.set({ ...IDLE_STATE })
  }
}

export const recorder = new RecorderEngine()
