import { Camera, CameraOff, MousePointerClick, RefreshCw } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import type {
  AppSettings,
  ClickDuration,
  ClickStyle,
  EffectSize,
  OverlayPosition,
  WebcamBackdrop,
  WebcamShape
} from '../../../shared/types'
import { Card, Field, Segmented, Toggle } from './ui'

const SIZE_OPTIONS: { value: EffectSize; label: string }[] = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' }
]

// ------------------------------------------------------------ webcam

interface WebcamProps {
  settings: AppSettings
  patch: (p: Partial<AppSettings>) => void
  disabled: boolean
  devices: MediaDeviceInfo[]
  onRefreshDevices: () => void
  stream: MediaStream | null
  error: string | null
}

const SHAPE_LABEL: Record<WebcamShape, string> = { circle: 'Circle', rect: 'Rectangle', rounded: 'Rounded' }

const POSITIONS: { value: OverlayPosition; label: string }[] = [
  { value: 'top-left', label: 'Top left' },
  { value: 'top-right', label: 'Top right' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'bottom-right', label: 'Bottom right' }
]

export function WebcamCard(p: WebcamProps): ReactNode {
  const { settings: s, patch, disabled } = p
  const videoRef = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = p.stream
  }, [p.stream])
  const noDevices = p.devices.length === 0

  return (
    <Card
      title="Webcam"
      icon={<Camera size={16} />}
      collapseId="webcam"
      summary={s.webcamEnabled ? `${SHAPE_LABEL[s.webcamShape]} · ${POSITIONS.find((x) => x.value === s.webcamPosition)?.label}` : 'Off'}
      action={<Toggle label="Enable webcam" checked={s.webcamEnabled} disabled={disabled} onChange={(v) => patch({ webcamEnabled: v })} />}
    >
      {!s.webcamEnabled ? (
        <p className="hint flush">Add your face to the corner of the video.</p>
      ) : (
        <div className="stack">
          {noDevices && !p.stream ? (
            <div className="notice">
              <CameraOff size={18} />
              <div>
                <b>No webcam detected</b>
                <span>Connect a camera, then refresh. Screen recording still works without one.</span>
              </div>
              <button className="icon-btn" onClick={p.onRefreshDevices} title="Look for webcams" aria-label="Look for webcams">
                <RefreshCw size={15} />
              </button>
            </div>
          ) : (
            <>
              <select
                className="select"
                value={s.webcamDeviceId}
                disabled={disabled}
                onChange={(e) => patch({ webcamDeviceId: e.target.value })}
                aria-label="Webcam device"
              >
                <option value="">Default camera</option>
                {p.devices.map((d, i) => (
                  <option key={d.deviceId || i} value={d.deviceId}>
                    {d.label || `Camera ${i + 1}`}
                  </option>
                ))}
              </select>
              <div className="cam-preview">
                {p.stream ? (
                  <video ref={videoRef} autoPlay muted playsInline />
                ) : (
                  <div className="cam-empty">
                    <CameraOff size={20} />
                    <span>{disabled ? 'Camera is in use by the recording' : (p.error ?? 'Starting camera…')}</span>
                  </div>
                )}
              </div>
            </>
          )}

          <Field label="Position">
            <div className="corner-picker" role="radiogroup" aria-label="Webcam position">
              {POSITIONS.map((pos) => (
                <button
                  key={pos.value}
                  type="button"
                  role="radio"
                  aria-checked={s.webcamPosition === pos.value}
                  aria-label={pos.label}
                  title={pos.label}
                  disabled={disabled}
                  className={`corner ${pos.value} ${s.webcamPosition === pos.value ? 'active' : ''}`}
                  onClick={() => patch({ webcamPosition: pos.value })}
                >
                  <span className={`corner-dot shape-${s.webcamShape}`} />
                </button>
              ))}
            </div>
          </Field>
          <Field label="Shape">
            <Segmented<WebcamShape>
              ariaLabel="Webcam shape"
              value={s.webcamShape}
              disabled={disabled}
              options={[
                { value: 'circle', label: 'Circle' },
                { value: 'rect', label: 'Rectangle' },
                { value: 'rounded', label: 'Rounded' }
              ]}
              onChange={(v) => patch({ webcamShape: v })}
            />
          </Field>
          <Field label="Size">
            <Segmented<EffectSize> ariaLabel="Webcam size" value={s.webcamSize} disabled={disabled} options={SIZE_OPTIONS} onChange={(v) => patch({ webcamSize: v })} />
          </Field>
          <Field label="Background">
            <select
              className="select"
              value={s.webcamBackdrop}
              disabled={disabled}
              onChange={(e) => patch({ webcamBackdrop: e.target.value as WebcamBackdrop })}
              aria-label="Webcam background"
            >
              <option value="none">None</option>
              <option value="shadow">Soft shadow</option>
              <option value="dark">Dark frame</option>
              <option value="light">Light frame</option>
              <option value="peeko">Peeko gradient frame</option>
            </select>
          </Field>
          <div className="row between">
            <span>Border</span>
            <Toggle label="Webcam border" checked={s.webcamBorder} disabled={disabled} onChange={(v) => patch({ webcamBorder: v })} />
          </div>
        </div>
      )}
    </Card>
  )
}

// ------------------------------------------------------------ mouse effects

const COLORS: { value: string; label: string }[] = [
  { value: '#FFD43B', label: 'Yellow' },
  { value: '#4DABF7', label: 'Blue' },
  { value: '#FF4D5E', label: 'Red' },
  { value: '#51CF66', label: 'Green' }
]

interface MouseProps {
  settings: AppSettings
  patch: (p: Partial<AppSettings>) => void
  disabled: boolean
}

export function MouseEffectsCard({ settings: s, patch, disabled }: MouseProps): ReactNode {
  const isPreset = COLORS.some((c) => c.value.toLowerCase() === s.clickColor.toLowerCase())
  return (
    <Card
      title="Mouse effects"
      icon={<MousePointerClick size={16} />}
      collapseId="mouse"
      summary={
        s.clickEnabled ? (
          <>
            <span className="summary-dot" style={{ background: s.clickColor }} />
            {`${s.clickStyle[0].toUpperCase()}${s.clickStyle.slice(1)} · ${s.clickDuration} ms`}
          </>
        ) : (
          'Off'
        )
      }
      action={
        <Toggle label="Enable mouse click highlighting" checked={s.clickEnabled} disabled={disabled} onChange={(v) => patch({ clickEnabled: v })} />
      }
    >
      {!s.clickEnabled ? (
        <p className="hint flush">Show a ring wherever you click, so viewers can follow along.</p>
      ) : (
        <div className="stack">
          <Field label="Highlight color">
            <div className="swatches" role="radiogroup" aria-label="Highlight color">
              {COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  role="radio"
                  aria-checked={s.clickColor.toLowerCase() === c.value.toLowerCase()}
                  aria-label={c.label}
                  title={c.label}
                  disabled={disabled}
                  className={`swatch ${s.clickColor.toLowerCase() === c.value.toLowerCase() ? 'active' : ''}`}
                  style={{ background: c.value }}
                  onClick={() => patch({ clickColor: c.value })}
                />
              ))}
              <label className={`swatch custom ${isPreset ? '' : 'active'}`} title="Custom color">
                <input
                  type="color"
                  value={s.clickColor}
                  disabled={disabled}
                  onChange={(e) => patch({ clickColor: e.target.value })}
                  aria-label="Custom highlight color"
                />
                <span style={{ background: isPreset ? undefined : s.clickColor }}>Custom</span>
              </label>
            </div>
          </Field>
          <Field label="Size">
            <Segmented<EffectSize> ariaLabel="Highlight size" value={s.clickSize} disabled={disabled} options={SIZE_OPTIONS} onChange={(v) => patch({ clickSize: v })} />
          </Field>
          <Field label="Animation">
            <Segmented<ClickStyle>
              ariaLabel="Animation style"
              value={s.clickStyle}
              disabled={disabled}
              options={[
                { value: 'ripple', label: 'Ripple' },
                { value: 'pulse', label: 'Pulse' },
                { value: 'double', label: 'Double' }
              ]}
              onChange={(v) => patch({ clickStyle: v })}
            />
          </Field>
          <Field label="Duration">
            <Segmented<ClickDuration>
              ariaLabel="Animation duration"
              value={s.clickDuration}
              disabled={disabled}
              options={[
                { value: 300, label: '300 ms' },
                { value: 500, label: '500 ms' },
                { value: 800, label: '800 ms' }
              ]}
              onChange={(v) => patch({ clickDuration: v })}
            />
          </Field>
          <div className="row between">
            <span>Left click</span>
            <Toggle label="Highlight left clicks" checked={s.clickLeft} disabled={disabled} onChange={(v) => patch({ clickLeft: v })} />
          </div>
          <div className="row between">
            <span>
              Right click <small className="muted">(dashed ring)</small>
            </span>
            <Toggle label="Highlight right clicks" checked={s.clickRight} disabled={disabled} onChange={(v) => patch({ clickRight: v })} />
          </div>
          {!s.clickLeft && !s.clickRight && <p className="error-text">Turn on left or right clicks to see highlights.</p>}
        </div>
      )}
    </Card>
  )
}
