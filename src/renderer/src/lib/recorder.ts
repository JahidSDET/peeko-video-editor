import {
  ALL_DISPLAYS_ID,
  IDLE_STATE,
  RESOLUTION_HEIGHT,
  type AppSettings,
  type CaptureSource,
  type DisplayInfo,
  type FinishResult,
  type RecState
} from '../../../shared/types'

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

/**
 * Owns the whole capture pipeline: display + loopback streams, microphone,
 * Web Audio mixing, MediaRecorder and chunk streaming to the main process.
 * Audio and video go through a single MediaRecorder, so they share one clock.
 */
class RecorderEngine {
  private state: RecState = { ...IDLE_STATE }
  private listeners = new Set<Listener>()
  private finishListeners = new Set<FinishListener>()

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
  private compositeTimer: number | null = null
  private cancelCountdown: (() => void) | null = null

  getState(): RecState {
    return this.state
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn)
    fn(this.state)
    return () => this.listeners.delete(fn)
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
      await window.api.sessionStart()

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

  private async acquireVideo(o: StartOptions): Promise<MediaStreamTrack> {
    const { fps, systemAudioEnabled } = o.settings
    if (o.sourceId !== ALL_DISPLAYS_ID) {
      const ms = await this.grab(o.sourceId, systemAudioEnabled, fps)
      const track = ms.getVideoTracks()[0]
      if (!track) throw new Error('Screen capture failed: no video track was returned.')
      track.contentHint = 'detail' // favour sharp text over smooth motion
      return track
    }
    // Every monitor composited into one canvas, laid out like Windows arranges them.
    const screens = o.sources.filter((s) => s.kind === 'screen')
    const parts: { video: HTMLVideoElement; display: DisplayInfo }[] = []
    for (const [i, s] of screens.entries()) {
      const ms = await this.grab(s.id, systemAudioEnabled && i === 0, fps)
      const video = document.createElement('video')
      video.muted = true
      video.srcObject = new MediaStream(ms.getVideoTracks())
      await video.play()
      this.videoEls.push(video)
      parts.push({ video, display: o.displays.find((d) => d.id === s.displayId) ?? o.displays[i] ?? o.displays[0] })
    }
    return this.composite(parts, fps)
  }

  private composite(parts: { video: HTMLVideoElement; display: DisplayInfo }[], fps: number): MediaStreamTrack {
    const minX = Math.min(...parts.map((p) => p.display.bounds.x))
    const minY = Math.min(...parts.map((p) => p.display.bounds.y))
    const maxX = Math.max(...parts.map((p) => p.display.bounds.x + p.display.bounds.width))
    const maxY = Math.max(...parts.map((p) => p.display.bounds.y + p.display.bounds.height))
    const scale = Math.min(Math.max(...parts.map((p) => p.display.scaleFactor)), 7680 / (maxX - minX))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(((maxX - minX) * scale) / 2) * 2
    canvas.height = Math.round(((maxY - minY) * scale) / 2) * 2
    const ctx = canvas.getContext('2d', { alpha: false })!
    const draw = (): void => {
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      for (const { video, display: d } of parts) {
        ctx.drawImage(video, (d.bounds.x - minX) * scale, (d.bounds.y - minY) * scale, d.bounds.width * scale, d.bounds.height * scale)
      }
    }
    draw()
    // setInterval (not rAF) so drawing continues while the window is minimized.
    this.compositeTimer = window.setInterval(draw, 1000 / fps)
    const track = canvas.captureStream(fps).getVideoTracks()[0]
    this.extraTracks.push(track)
    return track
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
    if (this.compositeTimer) window.clearInterval(this.compositeTimer)
    this.compositeTimer = null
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
