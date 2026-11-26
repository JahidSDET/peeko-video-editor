import { AppWindow, Monitor, MonitorSmartphone, RefreshCw } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { ALL_DISPLAYS_ID, type CaptureSource, type DisplayInfo } from '../../../shared/types'

interface Props {
  sources: CaptureSource[]
  displays: DisplayInfo[]
  selectedId: string
  onSelect: (id: string) => void
  onRefresh: () => void
  loading: boolean
  disabled: boolean
}

export function screenLabel(src: CaptureSource, displays: DisplayInfo[], index: number): string {
  const d = displays.find((x) => x.id === src.displayId)
  if (displays.length <= 1) return 'Entire screen'
  const size = d ? ` · ${Math.round(d.bounds.width * d.scaleFactor)}×${Math.round(d.bounds.height * d.scaleFactor)}` : ''
  return `Screen ${index + 1}${d?.primary ? ' (main)' : ''}${size}`
}

export default function SourcePicker(p: Props): ReactNode {
  const [tab, setTab] = useState<'screens' | 'windows'>(
    p.selectedId.startsWith('window:') ? 'windows' : 'screens'
  )
  const screens = p.sources.filter((s) => s.kind === 'screen')
  const windows = p.sources.filter((s) => s.kind === 'window')

  return (
    <div className="source-picker">
      <div className="picker-head">
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'screens'} className={tab === 'screens' ? 'active' : ''} onClick={() => setTab('screens')}>
            <Monitor size={15} /> Screens <span className="count">{screens.length}</span>
          </button>
          <button role="tab" aria-selected={tab === 'windows'} className={tab === 'windows' ? 'active' : ''} onClick={() => setTab('windows')}>
            <AppWindow size={15} /> Windows <span className="count">{windows.length}</span>
          </button>
        </div>
        <button className="btn ghost sm" onClick={p.onRefresh} disabled={p.loading} title="Refresh sources">
          <RefreshCw size={14} className={p.loading ? 'spin' : ''} /> Refresh
        </button>
      </div>

      <div className="source-grid">
        {tab === 'screens' && screens.length > 1 && (
          <SourceTile
            selected={p.selectedId === ALL_DISPLAYS_ID}
            disabled={p.disabled}
            onClick={() => p.onSelect(ALL_DISPLAYS_ID)}
            label="All displays"
            sub="Full desktop across every monitor"
            icon={<MonitorSmartphone size={14} />}
          >
            <div className="multi-thumb">
              {screens.map((s) => (
                <img key={s.id} src={s.thumbnail} alt="" />
              ))}
            </div>
          </SourceTile>
        )}
        {(tab === 'screens' ? screens : windows).map((s, i) => (
          <SourceTile
            key={s.id}
            selected={p.selectedId === s.id}
            disabled={p.disabled}
            onClick={() => p.onSelect(s.id)}
            label={s.kind === 'screen' ? screenLabel(s, p.displays, i) : s.name}
            icon={s.appIcon ? <img className="app-icon" src={s.appIcon} alt="" /> : s.kind === 'screen' ? <Monitor size={14} /> : <AppWindow size={14} />}
          >
            {s.thumbnail ? <img src={s.thumbnail} alt="" /> : <div className="thumb-empty">No preview</div>}
          </SourceTile>
        ))}
        {tab === 'windows' && windows.length === 0 && (
          <div className="empty-inline">No open windows found. Open the app you want to record, then press Refresh.</div>
        )}
      </div>
    </div>
  )
}

function SourceTile(props: {
  selected: boolean
  disabled: boolean
  onClick: () => void
  label: string
  sub?: string
  icon: ReactNode
  children: ReactNode
}): ReactNode {
  return (
    <button
      type="button"
      className={`source-tile ${props.selected ? 'selected' : ''}`}
      onClick={props.onClick}
      disabled={props.disabled}
      aria-pressed={props.selected}
      title={props.label}
    >
      <div className="thumb">{props.children}</div>
      <div className="tile-label">
        {props.icon}
        <span>{props.label}</span>
      </div>
      {props.sub && <div className="tile-sub">{props.sub}</div>}
    </button>
  )
}
