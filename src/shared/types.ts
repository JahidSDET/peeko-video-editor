// Types shared by the main process, the preload bridge and the renderer.

export type Resolution = '720' | '1080' | '1440'
export type FrameRate = 24 | 30 | 60
export type Quality = 'low' | 'medium' | 'high'
export type Countdown = 0 | 3 | 5 | 10

export type OverlayPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
export type WebcamShape = 'circle' | 'rect' | 'rounded'
export type EffectSize = 'small' | 'medium' | 'large'
export type WebcamBackdrop = 'none' | 'shadow' | 'dark' | 'light' | 'peeko'
export type ClickStyle = 'ripple' | 'pulse' | 'double'
export type ClickDuration = 300 | 500 | 800
export type ThemeSetting = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

export interface AppSettings {
  saveDir: string
  resolution: Resolution
  fps: FrameRate
  quality: Quality
  countdown: Countdown
  micEnabled: boolean
  micDeviceId: string
  /** Microphone gain in percent, 0–200. */
  micVolume: number
  systemAudioEnabled: boolean
  /** Minimize the main window while recording. */
  minimizeOnRecord: boolean
  /** Keep the app's own windows out of the captured video. */
  hideAppFromCapture: boolean
  lastSourceId: string
  theme: ThemeSetting

  webcamEnabled: boolean
  webcamDeviceId: string
  webcamPosition: OverlayPosition
  webcamShape: WebcamShape
  webcamSize: EffectSize
  webcamBorder: boolean
  webcamBackdrop: WebcamBackdrop

  clickEnabled: boolean
  /** CSS hex colour. */
  clickColor: string
  clickSize: EffectSize
  clickDuration: ClickDuration
  clickStyle: ClickStyle
  clickLeft: boolean
  clickRight: boolean
}

export const DEFAULT_SETTINGS: AppSettings = {
  saveDir: '',
  resolution: '1080',
  fps: 30,
  quality: 'high',
  countdown: 3,
  micEnabled: true,
  micDeviceId: '',
  micVolume: 100,
  systemAudioEnabled: true,
  minimizeOnRecord: true,
  hideAppFromCapture: true,
  lastSourceId: '',
  theme: 'system',

  webcamEnabled: false,
  webcamDeviceId: '',
  webcamPosition: 'bottom-right',
  webcamShape: 'circle',
  webcamSize: 'medium',
  webcamBorder: true,
  webcamBackdrop: 'shadow',

  clickEnabled: false,
  clickColor: '#FFD43B',
  clickSize: 'medium',
  clickDuration: 500,
  clickStyle: 'ripple',
  clickLeft: true,
  clickRight: true
}

export const RESOLUTION_HEIGHT: Record<Resolution, number> = { '720': 720, '1080': 1080, '1440': 1440 }

/** Pseudo source id that composites every monitor into one video. */
export const ALL_DISPLAYS_ID = 'all-displays'

export interface CaptureSource {
  id: string
  name: string
  kind: 'screen' | 'window'
  thumbnail: string
  appIcon: string | null
  displayId: string
}

export interface DisplayInfo {
  id: string
  label: string
  bounds: { x: number; y: number; width: number; height: number }
  scaleFactor: number
  primary: boolean
}

export interface SourceList {
  sources: CaptureSource[]
  displays: DisplayInfo[]
}

export interface RecordingItem {
  path: string
  fileName: string
  name: string
  sizeBytes: number
  createdAt: number
  durationMs: number
  width: number
  height: number
  url: string
  thumbUrl: string | null
}

export type RecStatus = 'idle' | 'preparing' | 'countdown' | 'recording' | 'paused' | 'saving'

export interface RecState {
  status: RecStatus
  elapsedMs: number
  countdown: number
  /** 0–1 microphone input level. */
  micLevel: number
  /** 0–1 MP4 conversion progress. */
  saveProgress: number
}

export const IDLE_STATE: RecState = { status: 'idle', elapsedMs: 0, countdown: 0, micLevel: 0, saveProgress: 0 }

export type ControlAction = 'toggle' | 'pause' | 'stop' | 'cancel'

/** Which capture target the main process maps global mouse clicks onto. */
export interface SessionOptions {
  sourceId: string
  /** desktopCapturer display_id for screen sources. */
  displayId: string
  trackClicks: boolean
}

/** A mouse click, normalised to the captured area (0–1 on each axis). */
export interface ClickEvent {
  x: number
  y: number
  button: 'left' | 'right'
}

export interface FinishMeta {
  durationMs: number
  hasAudio: boolean
  /** Optional file name chosen before recording (without extension). */
  name?: string
}

export interface FinishResult {
  ok: boolean
  item?: RecordingItem
  error?: string
  /** When conversion fails, the raw capture is kept here so nothing is lost. */
  fallbackPath?: string
}

export type LegalDoc = 'EULA' | 'PRIVACY_POLICY' | 'TERMS_OF_SALE_AND_REFUNDS' | 'THIRD_PARTY_NOTICES'

/** Application identity, read from package.json by the main process. */
export interface AppInfo {
  name: string
  version: string
  description: string
  author: string
  electron: string
  chrome: string
  node: string
}

export type Result<T = void> = { ok: true; value: T } | { ok: false; error: string }

/** The API the preload script exposes on `window.api`. */
export interface Api {
  getAppInfo(): Promise<AppInfo>
  /** Opens a bundled legal document in the default text viewer. */
  openLegal(doc: LegalDoc): Promise<boolean>
  /** The theme actually shown (system setting resolved). */
  getTheme(): Promise<ResolvedTheme>
  setTheme(theme: ThemeSetting): Promise<ResolvedTheme>
  onTheme(cb: (theme: ResolvedTheme) => void): () => void
  listSources(): Promise<SourceList>
  selectSource(sourceId: string, withSystemAudio: boolean): Promise<void>

  getSettings(): Promise<AppSettings>
  updateSettings(patch: Partial<AppSettings>): Promise<AppSettings>
  chooseSaveDir(): Promise<string | null>

  recBegin(): Promise<string>
  recChunk(sessionId: string, data: Uint8Array): void
  recFinish(sessionId: string, meta: FinishMeta): Promise<FinishResult>
  recCancel(sessionId: string): Promise<void>
  onSaveProgress(cb: (progress: number) => void): () => void

  /** Resolves with whether global click tracking could be started. */
  sessionStart(opts: SessionOptions): Promise<{ clicksActive: boolean }>
  sessionEnd(): Promise<void>
  sendState(state: RecState): void
  onState(cb: (state: RecState) => void): () => void
  onControl(cb: (action: ControlAction) => void): () => void
  onClick(cb: (click: ClickEvent) => void): () => void
  control(action: ControlAction): void

  listRecordings(): Promise<RecordingItem[]>
  renameRecording(path: string, newName: string): Promise<Result<RecordingItem>>
  deleteRecording(path: string): Promise<Result>
  showInFolder(path: string): Promise<void>
  openFile(path: string): Promise<void>
  openSaveDir(): Promise<void>
}
