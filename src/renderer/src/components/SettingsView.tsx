import { EyeOff, Folder, FolderOpen, Keyboard, Minimize2, Monitor, Moon, Palette, Settings2, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import type { AppSettings, ThemeSetting } from '../../../shared/types'
import AboutSection from './AboutSection'
import { Card, Toggle } from './ui'

interface Props {
  settings: AppSettings
  patch: (p: Partial<AppSettings>) => void
  onSaveDirChanged: () => void
  onThemeChange: (t: ThemeSetting) => void
}

export default function SettingsView({ settings, patch, onSaveDirChanged, onThemeChange }: Props): ReactNode {
  const chooseDir = async (): Promise<void> => {
    const dir = await window.api.chooseSaveDir()
    if (dir) {
      patch({ saveDir: dir })
      onSaveDirChanged()
    }
  }

  return (
    <div className="settings-view">
      <div className="view-head">
        <div>
          <h1>Settings</h1>
          <p className="muted">Video, audio and countdown options are on the Record screen.</p>
        </div>
      </div>

      <div className="settings-grid">
        <Card title="Appearance" icon={<Palette size={16} />}>
          <div className="setting-row flush-top">
            <div className="setting-text">
              <span>Theme</span>
              <small>System follows your Windows light/dark setting.</small>
            </div>
          </div>
          <div className="segmented theme-options" role="radiogroup" aria-label="Theme">
            {(
              [
                { value: 'light', label: 'Light', icon: <Sun size={14} /> },
                { value: 'dark', label: 'Dark', icon: <Moon size={14} /> },
                { value: 'system', label: 'System', icon: <Monitor size={14} /> }
              ] as const
            ).map((o) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={settings.theme === o.value}
                className={settings.theme === o.value ? 'active' : ''}
                onClick={() => onThemeChange(o.value)}
              >
                {o.icon}
                {o.label}
              </button>
            ))}
          </div>
        </Card>

        <Card title="Save location" icon={<Folder size={16} />}>
          <div className="path-box mono" title={settings.saveDir}>
            {settings.saveDir}
          </div>
          <div className="row gap">
            <button className="btn secondary" onClick={chooseDir}>
              <Folder size={15} /> Change folder…
            </button>
            <button className="btn ghost" onClick={() => window.api.openSaveDir()}>
              <FolderOpen size={15} /> Open
            </button>
          </div>
        </Card>

        <Card title="While recording" icon={<Settings2 size={16} />}>
          <div className="setting-row">
            <Minimize2 size={16} className="muted" />
            <div className="setting-text">
              <span>Minimize the app when recording starts</span>
              <small>A small control bar stays on top so you can pause or stop.</small>
            </div>
            <Toggle label="Minimize when recording" checked={settings.minimizeOnRecord} onChange={(v) => patch({ minimizeOnRecord: v })} />
          </div>
          <div className="setting-row">
            <EyeOff size={16} className="muted" />
            <div className="setting-text">
              <span>Hide this app from recordings</span>
              <small>Keeps the main window out of the video. The control bar is always hidden.</small>
            </div>
            <Toggle label="Hide app from recordings" checked={settings.hideAppFromCapture} onChange={(v) => patch({ hideAppFromCapture: v })} />
          </div>
        </Card>

        <Card title="Keyboard shortcuts" icon={<Keyboard size={16} />}>
          <p className="hint">These work everywhere, even when the app is minimized.</p>
          <dl className="shortcut-list">
            <dt>Start / stop recording</dt>
            <dd>
              <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>R</kbd>
            </dd>
            <dt>Pause / resume</dt>
            <dd>
              <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd>
            </dd>
          </dl>
        </Card>

        <AboutSection />
      </div>
    </div>
  )
}
