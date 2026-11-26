import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { Api, ClickEvent, ControlAction, RecState, ResolvedTheme } from '../shared/types'

function listen<T>(channel: string, cb: (value: T) => void): () => void {
  const handler = (_e: IpcRendererEvent, value: T): void => cb(value)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

const api: Api = {
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  openLegal: (doc) => ipcRenderer.invoke('app:open-legal', doc),
  getTheme: () => ipcRenderer.invoke('theme:get'),
  setTheme: (theme) => ipcRenderer.invoke('theme:set', theme),
  onTheme: (cb) => listen<ResolvedTheme>('theme:changed', cb),
  listSources: () => ipcRenderer.invoke('sources:list'),
  selectSource: (sourceId, withSystemAudio) => ipcRenderer.invoke('capture:select', sourceId, withSystemAudio),

  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (patch) => ipcRenderer.invoke('settings:update', patch),
  chooseSaveDir: () => ipcRenderer.invoke('settings:choose-dir'),

  recBegin: () => ipcRenderer.invoke('rec:begin'),
  recChunk: (sessionId, data) => ipcRenderer.send('rec:chunk', sessionId, data),
  recFinish: (sessionId, meta) => ipcRenderer.invoke('rec:finish', sessionId, meta),
  recCancel: (sessionId) => ipcRenderer.invoke('rec:cancel', sessionId),
  onSaveProgress: (cb) => listen<number>('rec:progress', cb),

  sessionStart: (opts) => ipcRenderer.invoke('session:start', opts),
  sessionEnd: () => ipcRenderer.invoke('session:end'),
  sendState: (state) => ipcRenderer.send('rec:state', state),
  onState: (cb) => listen<RecState>('rec:state', cb),
  onControl: (cb) => listen<ControlAction>('control', cb),
  onClick: (cb) => listen<ClickEvent>('mouse:click', cb),
  control: (action) => ipcRenderer.send('control', action),

  listRecordings: () => ipcRenderer.invoke('library:list'),
  renameRecording: (path, newName) => ipcRenderer.invoke('library:rename', path, newName),
  deleteRecording: (path) => ipcRenderer.invoke('library:delete', path),
  showInFolder: (path) => ipcRenderer.invoke('library:show', path),
  openFile: (path) => ipcRenderer.invoke('library:open', path),
  openSaveDir: () => ipcRenderer.invoke('library:open-dir')
}

contextBridge.exposeInMainWorld('api', api)
