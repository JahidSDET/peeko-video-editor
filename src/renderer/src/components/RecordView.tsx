import { Check, Circle, Clapperboard, Film, Mic, MicOff, Pause, Play, Square, Volume2 } from 'lucide-react'
import type { ReactNode } from 'react'
import {
  ALL_DISPLAYS_ID,
  RESOLUTION_HEIGHT,
  type AppSettings,
  type CaptureSource,
  type Countdown,
  type DisplayInfo,
  type FrameRate,
  type Quality,
  type RecState,
  type Resolution
} from '../../../shared/types'
import { cleanFileName, formatDuration, isUsableName } from '../lib/format'
import { useAudioInputs, useMicPreview, useVideoInputs, useWebcamStream } from '../lib/hooks'
import { MouseEffectsCard, WebcamCard } from './EffectsCards'
import LayoutPreview from './LayoutPreview'
import SourcePicker from './SourcePicker'
import { Card, Field, LevelMeter, Segmented, Toggle } from './ui'

interface Props {
  settings: AppSettings
  patch: (p: Partial<AppSettings>) => void
  sources: CaptureSource[]
  displays: DisplayInfo[]
  selectedId: string
  onSelect: (id: string) => void
  onRefresh: () => void
  loadingSources: boolean
  state: RecState
  onStart: () => void
  recordingName: string
  onRecordingNameChange: (name: string) => void
  onPause: () => void
  onStop: () => void
}

/** Native pixel height of the selected source, when we can know it. */
export function nativeHeight(id: string, sources: CaptureSource[], displays: DisplayInfo[]): number | null {
  const physical = (d: DisplayInfo): number => Math.round(d.bounds.height * d.scaleFactor)
  if (id === ALL_DISPLAYS_ID) return displays.length ? Math.max(...displays.map(physical)) : null
  const src = sources.find((s) => s.id === id)
  if (src?.kind !== 'screen') return null
  const d = displays.find((x) => x.id === src.displayId) ?? (displays.length === 1 ? displays[0] : undefined)
  return d ? physical(d) : null
}

export default function RecordView(p: Props): ReactNode {
  const { settings, patch, state } = p
  const idle = state.status === 'idle'
  const active = state.status === 'recording' || state.status === 'paused'
  const { devices, refresh } = useAudioInputs()
  const preview = useMicPreview(idle && settings.micEnabled, settings.micDeviceId, settings.micVolume, refresh)
  const micLevel = idle ? preview.level : state.micLevel
  const cams = useVideoInputs()
  // The setup preview releases the camera while recording; the recorder opens its own.
  const cam = useWebcamStream(idle && settings.webcamEnabled, settings.webcamDeviceId, cams.refresh)

  const native = nativeHeight(p.selectedId, p.sources, p.displays)
  const resOptions = (['720', '1080', '1440'] as Resolution[]).map((r) => {
    const unsupported = native !== null && RESOLUTION_HEIGHT[r] > native
    return {
      value: r,
      label: `${r}p`,
      disabled: unsupported,
      title: unsupported ? `This source is only ${native}px tall` : undefined
    }
  })
  const nothingSelected = !p.sources.some((s) => s.id === p.selectedId) && p.selectedId !== ALL_DISPLAYS_ID
  const nameMissing = !isUsableName(p.recordingName)
  const canStart = idle && !nothingSelected && !nameMissing

  return (
    <div className="record-view">
      <div className="record-main">
        <div className="view-head">
          <div>
            <h1>New recording</h1>
            <p className="muted">Choose what to capture, check your audio, then press record.</p>
          </div>
        </div>
        <SourcePicker
          sources={p.sources}
          displays={p.displays}
          selectedId={p.selectedId}
          onSelect={p.onSelect}
          onRefresh={p.onRefresh}
          loading={p.loadingSources}
          disabled={!idle}
        />
        {(settings.webcamEnabled || settings.clickEnabled) && (
          <LayoutPreview
            settings={settings}
            sources={p.sources}
            displays={p.displays}
            selectedId={p.selectedId}
            webcam={cam.stream}
          />
        )}
      </div>

      <aside className="record-side">
        <Card
          title="Audio"
          icon={<Volume2 size={16} />}
          collapseId="audio"
          summary={
            [settings.micEnabled && `Mic ${settings.micVolume}%`, settings.systemAudioEnabled && 'System'].filter(Boolean).join(' + ') ||
            'No audio'
          }
        >
          <div className="row between">
            <label className="row gap">
              {settings.micEnabled ? <Mic size={16} /> : <MicOff size={16} className="muted" />}
              <span>Microphone</span>
            </label>
            <Toggle label="Microphone" checked={settings.micEnabled} disabled={!idle} onChange={(v) => patch({ micEnabled: v })} />
          </div>
          {settings.micEnabled && (
            <div className="stack sm indent">
              <select
                className="select"
                value={settings.micDeviceId}
                disabled={!idle}
                onChange={(e) => patch({ micDeviceId: e.target.value })}
                aria-label="Microphone device"
              >
                <option value="">System default microphone</option>
                {devices
                  .filter((d) => d.deviceId !== 'default')
                  .map((d, i) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label || `Microphone ${i + 1}`}
                    </option>
                  ))}
              </select>
              <div className="row gap">
                <input
                  type="range"
                  min={0}
                  max={200}
                  step={5}
                  value={settings.micVolume}
                  onChange={(e) => patch({ micVolume: Number(e.target.value) })}
                  aria-label="Microphone volume"
                  className="range"
                />
                <span className="mono small w-num">{settings.micVolume}%</span>
              </div>
              <LevelMeter level={micLevel} />
              {preview.error && idle && <p className="error-text">{preview.error}</p>}
            </div>
          )}
          <div className="divider" />
          <div className="row between">
            <label className="row gap">
              <Volume2 size={16} className={settings.systemAudioEnabled ? '' : 'muted'} />
              <span>System audio</span>
            </label>
            <Toggle
              label="System audio"
              checked={settings.systemAudioEnabled}
              disabled={!idle}
              onChange={(v) => patch({ systemAudioEnabled: v })}
            />
          </div>
          <p className="hint">Records everything you hear through your speakers or headphones.</p>
        </Card>

        <WebcamCard
          settings={settings}
          patch={patch}
          disabled={!idle}
          devices={cams.devices}
          onRefreshDevices={cams.refresh}
          stream={cam.stream}
          error={cam.error}
        />

        <MouseEffectsCard settings={settings} patch={patch} disabled={!idle} />

        <Card
          title="Output"
          icon={<Film size={16} />}
          collapseId="output"
          summary={`${settings.resolution}p · ${settings.fps} fps · ${settings.quality[0].toUpperCase()}${settings.quality.slice(1)}`}
        >
          <Field label="Resolution" hint={native ? `Source: ${native}p` : undefined}>
            <Segmented ariaLabel="Resolution" value={settings.resolution} options={resOptions} disabled={!idle} onChange={(v) => patch({ resolution: v })} />
          </Field>
          <Field label="Frame rate">
            <Segmented<FrameRate>
              ariaLabel="Frame rate"
              value={settings.fps}
              disabled={!idle}
              options={[24, 30, 60].map((f) => ({ value: f as FrameRate, label: `${f} fps` }))}
              onChange={(v) => patch({ fps: v })}
            />
          </Field>
          <Field label="Quality">
            <Segmented<Quality>
              ariaLabel="Quality"
              value={settings.quality}
              disabled={!idle}
              options={[
                { value: 'low', label: 'Low', title: 'Smallest files' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High', title: 'Best for YouTube' }
              ]}
              onChange={(v) => patch({ quality: v })}
            />
          </Field>
          <Field label="Countdown">
            <Segmented<Countdown>
              ariaLabel="Countdown"
              value={settings.countdown}
              disabled={!idle}
              options={[
                { value: 0, label: 'Off' },
                { value: 3, label: '3s' },
                { value: 5, label: '5s' },
                { value: 10, label: '10s' }
              ]}
              onChange={(v) => patch({ countdown: v })}
            />
          </Field>
          <p className="hint">Saved as MP4 (H.264 + AAC).</p>
        </Card>

        <div className="record-actions">
          <label className={`name-field ${nameMissing && idle ? 'missing' : 'ready'}`}>
            <span className="name-head">
              <span className="name-icon">
                <Clapperboard size={15} />
              </span>
              <span className="name-title">
                Video name <span className="required">*</span>
              </span>
              {!nameMissing && <Check size={15} className="name-ok" aria-label="Name set" />}
            </span>
            <input
              className="input name-input"
              value={p.recordingName}
              maxLength={150}
              disabled={!idle}
              required
              aria-required="true"
              placeholder="e.g. How to set up VS Code"
              onChange={(e) => p.onRecordingNameChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && canStart) p.onStart()
              }}
            />
            <span className="name-hint">
              {nameMissing ? 'Give your video a name to enable recording.' : `Saves as “${cleanFileName(p.recordingName)}.mp4”`}
            </span>
          </label>
          {active ? (
            <div className={`live-panel ${state.status}`}>
              <div className="live-time">
                <span className="rec-dot" />
                <span className="mono">{formatDuration(state.elapsedMs)}</span>
                <span className="live-label">{state.status === 'paused' ? 'Paused' : 'Recording'}</span>
              </div>
              <div className="row gap">
                <button className="btn secondary" onClick={p.onPause}>
                  {state.status === 'paused' ? <Play size={16} /> : <Pause size={16} />}
                  {state.status === 'paused' ? 'Resume' : 'Pause'}
                </button>
                <button className="btn danger" onClick={p.onStop}>
                  <Square size={14} fill="currentColor" /> Stop
                </button>
              </div>
            </div>
          ) : (
            <button
              className="btn record"
              onClick={p.onStart}
              disabled={!canStart}
              title={
                nothingSelected ? 'Select a screen or window first' : nameMissing ? 'Enter a video name first' : 'Ctrl+Shift+R'
              }
            >
              <Circle size={18} fill="currentColor" />
              {state.status === 'preparing' ? 'Preparing…' : state.status === 'countdown' ? `Starting in ${state.countdown}…` : 'Start recording'}
            </button>
          )}
          <p className="hint center">
            <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> start/stop · <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd> pause
          </p>
        </div>
      </aside>
    </div>
  )
}
