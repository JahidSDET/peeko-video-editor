import { Clock, FolderOpen, HardDrive, Play, RefreshCw, Trash2, Video } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { RecordingItem } from '../../../shared/types'
import { formatBytes, formatDate, formatDuration } from '../lib/format'

interface Props {
  items: RecordingItem[]
  loading: boolean
  saveDir: string
  onOpen: (item: RecordingItem) => void
  onDelete: (item: RecordingItem) => Promise<boolean>
  onRefresh: () => void
  onNewRecording: () => void
}

export default function LibraryView(p: Props): ReactNode {
  const [confirming, setConfirming] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const totalBytes = p.items.reduce((n, i) => n + i.sizeBytes, 0)

  const remove = async (item: RecordingItem): Promise<void> => {
    setDeleting(item.path)
    await p.onDelete(item)
    setDeleting(null)
    setConfirming(null)
  }

  return (
    <div className="library-view">
      <div className="view-head">
        <div>
          <h1>Recordings</h1>
          <p className="muted">
            {p.items.length} {p.items.length === 1 ? 'video' : 'videos'} · {formatBytes(totalBytes)} ·{' '}
            <span className="path" title={p.saveDir}>
              {p.saveDir}
            </span>
          </p>
        </div>
        <div className="row gap">
          <button className="btn ghost" onClick={p.onRefresh} disabled={p.loading}>
            <RefreshCw size={15} className={p.loading ? 'spin' : ''} /> Refresh
          </button>
          <button className="btn secondary" onClick={() => window.api.openSaveDir()}>
            <FolderOpen size={15} /> Open folder
          </button>
        </div>
      </div>

      {p.items.length === 0 && !p.loading ? (
        <div className="empty-state">
          <div className="empty-icon">
            <Video size={28} />
          </div>
          <h2>No recordings yet</h2>
          <p className="muted">Your videos will appear here as soon as you finish a recording.</p>
          <button className="btn primary" onClick={p.onNewRecording}>
            Start your first recording
          </button>
        </div>
      ) : (
        <div className="library-grid">
          {p.items.map((item) => {
            const isConfirming = confirming === item.path
            const isDeleting = deleting === item.path
            return (
              <div key={item.path} className={`rec-card ${isConfirming ? 'confirming' : ''}`}>
                <button className="rec-open" onClick={() => p.onOpen(item)} title={item.fileName} disabled={isConfirming}>
                  <div className="rec-thumb">
                    {item.thumbUrl ? <img src={item.thumbUrl} alt="" loading="lazy" /> : <Video size={28} className="muted" />}
                    <span className="duration-badge mono">{formatDuration(item.durationMs)}</span>
                    <span className="play-overlay">
                      <Play size={22} fill="currentColor" />
                    </span>
                  </div>
                  <div className="rec-info">
                    <div className="rec-name">{item.name}</div>
                    <div className="rec-meta">
                      <span>
                        <Clock size={12} /> {formatDate(item.createdAt)}
                      </span>
                      <span>
                        <HardDrive size={12} /> {formatBytes(item.sizeBytes)}
                      </span>
                    </div>
                  </div>
                </button>

                {!isConfirming && (
                  <button
                    className="card-delete"
                    onClick={() => setConfirming(item.path)}
                    title="Delete recording"
                    aria-label={`Delete ${item.name}`}
                  >
                    <Trash2 size={15} />
                  </button>
                )}

                {isConfirming && (
                  <div className="card-confirm" role="alertdialog" aria-label={`Delete ${item.name}?`}>
                    <Trash2 size={22} />
                    <span>Move to Recycle Bin?</span>
                    <div className="row gap">
                      <button className="btn ghost sm" onClick={() => setConfirming(null)} disabled={isDeleting} autoFocus>
                        Cancel
                      </button>
                      <button className="btn danger sm" onClick={() => void remove(item)} disabled={isDeleting}>
                        {isDeleting ? 'Deleting…' : 'Delete'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
