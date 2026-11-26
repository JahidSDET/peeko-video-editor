import { GripVertical, Pause, Play, Square, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { IDLE_STATE, type RecState } from '../../../shared/types'
import { formatDuration } from '../lib/format'

/** The always-on-top control bar. It is excluded from screen capture. */
export default function MiniBar(): ReactNode {
  const [s, setS] = useState<RecState>(IDLE_STATE)
  useEffect(() => window.api.onState(setS), [])

  if (s.status === 'countdown' || s.status === 'preparing') {
    return (
      <div className="minibar countdown">
        <div className="drag">
          <GripVertical size={14} />
        </div>
        <div className="count-num mono">{s.countdown || '…'}</div>
        <div className="count-text">Recording starts soon</div>
        <button className="mb-btn" onClick={() => window.api.control('cancel')} title="Cancel">
          <X size={16} />
        </button>
      </div>
    )
  }

  const paused = s.status === 'paused'
  const bars = 5
  return (
    <div className={`minibar ${paused ? 'paused' : ''}`}>
      <div className="drag">
        <GripVertical size={14} />
      </div>
      <span className="rec-dot" />
      <span className="mb-time mono">{formatDuration(s.elapsedMs)}</span>
      <span className="mb-label">{paused ? 'Paused' : 'REC'}</span>
      <div className="mb-level" aria-hidden>
        {Array.from({ length: bars }, (_, i) => (
          <span key={i} className={s.micLevel * bars > i ? 'lit' : ''} style={{ height: `${6 + i * 3}px` }} />
        ))}
      </div>
      <div className="mb-actions">
        <button className="mb-btn" onClick={() => window.api.control('pause')} title={paused ? 'Resume (Ctrl+Shift+P)' : 'Pause (Ctrl+Shift+P)'}>
          {paused ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
        </button>
        <button className="mb-btn stop" onClick={() => window.api.control('stop')} title="Stop (Ctrl+Shift+R)">
          <Square size={14} fill="currentColor" />
        </button>
      </div>
    </div>
  )
}
