import { BookOpen, CircleDot, FolderOpen, Library, Settings } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ALL_DISPLAYS_ID,
  RESOLUTION_HEIGHT,
  type AppSettings,
  type CaptureSource,
  type DisplayInfo,
  type RecordingItem,
  type Resolution
} from '../../shared/types'
import logo from './assets/logo.svg'
import ApplicationVersion from './components/ApplicationVersion'
import HowToUsePage from './components/howto/HowToUsePage'
import ThemeToggle from './components/ThemeToggle'
import LibraryView from './components/LibraryView'
import PreviewModal from './components/PreviewModal'
import RecordView, { nativeHeight } from './components/RecordView'
import SettingsView from './components/SettingsView'
import { formatDuration, isUsableName } from './lib/format'
import { useRecState } from './lib/hooks'
import { recorder } from './lib/recorder'
import { setThemeSetting } from './lib/theme'

type View = 'record' | 'library' | 'help' | 'settings'
interface Toast {
  id: number
  kind: 'error' | 'success' | 'info'
  text: string
  action?: { label: string; run: () => void }
}

export default function App(): ReactNode {
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [view, setView] = useState<View>('record')
  const [sources, setSources] = useState<CaptureSource[]>([])
  const [displays, setDisplays] = useState<DisplayInfo[]>([])
  const [loadingSources, setLoadingSources] = useState(false)
  const [items, setItems] = useState<RecordingItem[]>([])
  const [loadingItems, setLoadingItems] = useState(false)
  const [preview, setPreview] = useState<{ item: RecordingItem; isNew: boolean } | null>(null)
  const [recordingName, setRecordingName] = useState('')
  const [toasts, setToasts] = useState<Toast[]>([])
  const state = useRecState()

  const toast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Date.now() + Math.random()
    setToasts((all) => [...all, { ...t, id }])
    window.setTimeout(() => setToasts((all) => all.filter((x) => x.id !== id)), t.kind === 'error' ? 9000 : 5000)
  }, [])

  const changeTheme = useCallback((theme: AppSettings['theme']) => {
    setSettings((s) => (s ? { ...s, theme } : s))
    void setThemeSetting(theme)
  }, [])

  const patch = useCallback((p: Partial<AppSettings>) => {
    setSettings((s) => (s ? { ...s, ...p } : s))
    void window.api.updateSettings(p)
  }, [])

  const loadSources = useCallback(async () => {
    setLoadingSources(true)
    try {
      const res = await window.api.listSources()
      setSources(res.sources)
      setDisplays(res.displays)
    } catch (err) {
      toast({ kind: 'error', text: `Could not list screens and windows: ${(err as Error).message}` })
    } finally {
      setLoadingSources(false)
    }
  }, [toast])

  const loadItems = useCallback(async () => {
    setLoadingItems(true)
    try {
      setItems(await window.api.listRecordings())
    } catch (err) {
      toast({ kind: 'error', text: `Could not read the recordings folder: ${(err as Error).message}` })
    } finally {
      setLoadingItems(false)
    }
  }, [toast])

  useEffect(() => {
    void window.api.getSettings().then(setSettings)
    void loadSources()
    void loadItems()
  }, [loadSources, loadItems])

  // Refresh the window list whenever the user comes back to the app.
  useEffect(() => {
    const onFocus = (): void => {
      if (recorder.getState().status === 'idle') void loadSources()
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [loadSources])

  // Resolve which source is selected (remembered across launches).
  const selectedId = (() => {
    if (!settings) return ''
    const id = settings.lastSourceId
    if (id === ALL_DISPLAYS_ID && sources.filter((s) => s.kind === 'screen').length > 1) return id
    if (sources.some((s) => s.id === id)) return id
    return sources.find((s) => s.kind === 'screen')?.id ?? ''
  })()

  // Never ask for more pixels than the selected screen has.
  useEffect(() => {
    if (!settings || !selectedId) return
    const native = nativeHeight(selectedId, sources, displays)
    if (native && RESOLUTION_HEIGHT[settings.resolution] > native) {
      const fit = (['1440', '1080', '720'] as Resolution[]).find((r) => RESOLUTION_HEIGHT[r] <= native) ?? '720'
      if (fit !== settings.resolution) patch({ resolution: fit })
    }
  }, [selectedId, sources, displays, settings, patch])

  // Live microphone volume changes during a recording.
  useEffect(() => {
    if (settings) recorder.setMicVolume(settings.micVolume)
  }, [settings?.micVolume]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = useCallback(async () => {
    if (!settings) return
    if (!selectedId) {
      toast({ kind: 'error', text: 'Select a screen or window to record first.' })
      setView('record')
      return
    }
    if (!isUsableName(recordingName)) {
      toast({ kind: 'error', text: 'Give your video a name before recording.' })
      setView('record')
      return
    }
    try {
      await recorder.start({ sourceId: selectedId, sources, displays, settings, name: recordingName })
    } catch (err) {
      toast({ kind: 'error', text: (err as Error).message })
      void loadSources()
    }
  }, [settings, selectedId, sources, displays, recordingName, toast, loadSources])

  // Tray, hotkeys and the mini bar all arrive here.
  const startRef = useRef(start)
  startRef.current = start
  useEffect(
    () =>
      window.api.onControl((action) => {
        const status = recorder.getState().status
        if (action === 'toggle') {
          if (status === 'idle') void startRef.current()
          else void recorder.stop()
        } else if (action === 'pause') recorder.togglePause()
        else if (action === 'stop') void recorder.stop()
        else if (action === 'cancel') recorder.cancel()
      }),
    []
  )

  useEffect(
    () =>
      recorder.onWarning((text) => toast({ kind: 'info', text })),
    [toast]
  )

  useEffect(
    () =>
      recorder.onFinished((res) => {
        if (res.ok && res.item) {
          const item = res.item
          setItems((all) => [item, ...all.filter((i) => i.path !== item.path)])
          setView('library')
          setPreview({ item, isNew: true })
          setRecordingName('')
        } else {
          const fallback = res.fallbackPath
          toast({
            kind: 'error',
            text: `Saving the MP4 failed: ${res.error ?? 'unknown error'}${fallback ? '. Your raw recording was kept.' : ''}`,
            action: fallback ? { label: 'Show file', run: () => window.api.openSaveDir() } : undefined
          })
          void loadItems()
        }
      }),
    [toast, loadItems]
  )

  if (!settings) return <div className="boot">Loading…</div>

  const active = state.status === 'recording' || state.status === 'paused'
  const nav: { id: View; label: string; icon: ReactNode }[] = [
    { id: 'record', label: 'Record', icon: <CircleDot size={18} /> },
    { id: 'library', label: 'Recordings', icon: <Library size={18} /> },
    { id: 'help', label: 'How to Use', icon: <BookOpen size={18} /> },
    { id: 'settings', label: 'Settings', icon: <Settings size={18} /> }
  ]

  return (
    <div className="app">
      <header className="titlebar">
        <div className="brand">
          <img className="logo" src={logo} alt="" />
          Peeko
        </div>
        {active && (
          <div className={`status-pill ${state.status}`}>
            <span className="rec-dot" />
            {state.status === 'paused' ? 'Paused' : 'REC'} <span className="mono">{formatDuration(state.elapsedMs)}</span>
          </div>
        )}
        <ThemeToggle onChange={changeTheme} />
      </header>

      <div className="body">
        <nav className="sidebar">
          {nav.map((n) => (
            <button
              key={n.id}
              className={`nav-item ${view === n.id ? 'active' : ''}`}
              onClick={() => setView(n.id)}
              title={n.label}
              aria-label={n.label}
            >
              {n.icon}
              <span>{n.label}</span>
              {n.id === 'library' && items.length > 0 && <span className="nav-count">{items.length}</span>}
            </button>
          ))}
          <div className="sidebar-foot">
            <button className="nav-item subtle" onClick={() => window.api.openSaveDir()} title="Open save folder" aria-label="Open save folder">
              <FolderOpen size={16} />
              <span>Save folder</span>
            </button>
            <ApplicationVersion className="sidebar-version" />
          </div>
        </nav>

        <main className="content">
          {view === 'record' && (
            <RecordView
              settings={settings}
              patch={patch}
              sources={sources}
              displays={displays}
              selectedId={selectedId}
              onSelect={(id) => patch({ lastSourceId: id })}
              onRefresh={loadSources}
              loadingSources={loadingSources}
              state={state}
              onStart={start}
              recordingName={recordingName}
              onRecordingNameChange={setRecordingName}
              onPause={() => recorder.togglePause()}
              onStop={() => void recorder.stop()}
            />
          )}
          {view === 'library' && (
            <LibraryView
              items={items}
              loading={loadingItems}
              saveDir={settings.saveDir}
              onOpen={(item) => setPreview({ item, isNew: false })}
              onDelete={async (item) => {
                const res = await window.api.deleteRecording(item.path)
                if (res.ok) {
                  setItems((all) => all.filter((i) => i.path !== item.path))
                  toast({ kind: 'info', text: `“${item.name}” moved to the Recycle Bin.` })
                } else toast({ kind: 'error', text: res.error })
                return res.ok
              }}
              onRefresh={loadItems}
              onNewRecording={() => setView('record')}
            />
          )}
          {view === 'help' && <HowToUsePage onNavigate={setView} />}
          {view === 'settings' && <SettingsView settings={settings} patch={patch} onSaveDirChanged={loadItems} onThemeChange={changeTheme} />}
        </main>
      </div>

      {state.status === 'saving' && (
        <div className="modal-backdrop">
          <div className="modal saving-modal" role="alertdialog" aria-label="Saving recording">
            <div className="spinner" />
            <h2>Saving your recording</h2>
            <p className="muted">
              Converting {formatDuration(state.elapsedMs)} of video to MP4 at {settings.resolution}p · {settings.fps} fps
            </p>
            <div className="progress">
              <div className="progress-fill" style={{ width: `${Math.round(state.saveProgress * 100)}%` }} />
            </div>
            <span className="mono small">{Math.round(state.saveProgress * 100)}%</span>
          </div>
        </div>
      )}

      {preview && (
        <PreviewModal
          item={preview.item}
          isNew={preview.isNew}
          onClose={() => setPreview(null)}
          onRenamed={(oldPath, item) => {
            setItems((all) => all.map((i) => (i.path === oldPath ? item : i)))
            setPreview({ item, isNew: false })
            toast({ kind: 'success', text: `Renamed to “${item.name}”` })
          }}
          onDeleted={(path) => {
            setItems((all) => all.filter((i) => i.path !== path))
            setPreview(null)
            toast({ kind: 'info', text: 'Recording moved to the Recycle Bin.' })
          }}
          onError={(text) => toast({ kind: 'error', text })}
        />
      )}

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            <span>{t.text}</span>
            {t.action && (
              <button className="btn ghost sm" onClick={t.action.run}>
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
