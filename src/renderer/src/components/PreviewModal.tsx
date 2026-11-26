import { Check, ExternalLink, FolderOpen, Pencil, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { RecordingItem } from '../../../shared/types'
import { formatBytes, formatDate, formatDuration } from '../lib/format'

interface Props {
  item: RecordingItem
  isNew: boolean
  onClose: () => void
  onRenamed: (oldPath: string, item: RecordingItem) => void
  onDeleted: (path: string) => void
  onError: (msg: string) => void
}

export default function PreviewModal({ item, isNew, onClose, onRenamed, onDeleted, onError }: Props): ReactNode {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(item.name)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => setName(item.name), [item.name])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !editing) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing, onClose])

  /** Windows locks files that are open, so release the player before file operations. */
  const releaseVideo = (): number => {
    const v = videoRef.current
    if (!v) return 0
    const t = v.currentTime
    v.pause()
    v.removeAttribute('src')
    v.load()
    return t
  }

  const saveName = async (): Promise<void> => {
    const trimmed = name.trim()
    if (!trimmed || trimmed === item.name) {
      setEditing(false)
      setName(item.name)
      return
    }
    setBusy(true)
    releaseVideo()
    const res = await window.api.renameRecording(item.path, trimmed)
    setBusy(false)
    if (res.ok) {
      setEditing(false)
      onRenamed(item.path, res.value)
    } else {
      onError(res.error)
      if (videoRef.current) videoRef.current.src = item.url
    }
  }

  const doDelete = async (): Promise<void> => {
    setBusy(true)
    releaseVideo()
    const res = await window.api.deleteRecording(item.path)
    setBusy(false)
    if (res.ok) onDeleted(item.path)
    else {
      onError(res.error)
      setConfirmDelete(false)
      if (videoRef.current) videoRef.current.src = item.url
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal preview-modal" role="dialog" aria-modal="true" aria-label={`Preview ${item.name}`}>
        <header className="modal-head">
          {editing ? (
            <form
              className="rename-form"
              onSubmit={(e) => {
                e.preventDefault()
                void saveName()
              }}
            >
              <input
                autoFocus
                className="input"
                value={name}
                maxLength={150}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.stopPropagation()
                    setEditing(false)
                    setName(item.name)
                  }
                }}
                aria-label="Recording name"
              />
              <span className="muted">.mp4</span>
              <button className="btn primary sm" type="submit" disabled={busy}>
                <Check size={14} /> Save
              </button>
            </form>
          ) : (
            <div className="title-row">
              {isNew && <span className="badge">Just saved</span>}
              <h2 title={item.fileName}>{item.name}</h2>
              <button className="icon-btn" onClick={() => setEditing(true)} title="Rename" aria-label="Rename">
                <Pencil size={15} />
              </button>
            </div>
          )}
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        <div className="player">
          <video ref={videoRef} src={item.url} controls autoPlay={isNew} preload="metadata" />
        </div>

        <footer className="modal-foot">
          <div className="meta-list">
            <span>
              <b>{formatDuration(item.durationMs)}</b> duration
            </span>
            <span>
              <b>{formatBytes(item.sizeBytes)}</b> size
            </span>
            {item.width > 0 && (
              <span>
                <b>
                  {item.width}×{item.height}
                </b>{' '}
                resolution
              </span>
            )}
            <span>{formatDate(item.createdAt)}</span>
          </div>
          <div className="row gap">
            {confirmDelete ? (
              <div className="confirm-row">
                <span>Move to Recycle Bin?</span>
                <button className="btn ghost sm" onClick={() => setConfirmDelete(false)} disabled={busy}>
                  Cancel
                </button>
                <button className="btn danger sm" onClick={doDelete} disabled={busy}>
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            ) : (
              <>
                <button className="btn ghost sm" onClick={() => window.api.showInFolder(item.path)}>
                  <FolderOpen size={14} /> Show in folder
                </button>
                <button className="btn ghost sm" onClick={() => window.api.openFile(item.path)}>
                  <ExternalLink size={14} /> Open in player
                </button>
                <button className="btn ghost sm danger-text" onClick={() => setConfirmDelete(true)}>
                  <Trash2 size={14} /> Delete
                </button>
              </>
            )}
          </div>
        </footer>
      </div>
    </div>
  )
}
