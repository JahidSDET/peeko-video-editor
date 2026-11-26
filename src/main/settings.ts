import { app } from 'electron'
import fs from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_SETTINGS, type AppSettings } from '../shared/types'

const settingsFile = (): string => join(app.getPath('userData'), 'settings.json')
const defaultSaveDir = (): string => join(app.getPath('videos'), 'Screen Recorder')

let cache: AppSettings | null = null

export function getSettings(): AppSettings {
  if (cache) return cache
  let saved: Partial<AppSettings> = {}
  try {
    saved = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'))
  } catch {
    // First run or unreadable file: fall back to defaults.
  }
  cache = { ...DEFAULT_SETTINGS, ...saved }
  if (!cache.saveDir) cache.saveDir = defaultSaveDir()
  return cache
}

export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  const next = { ...getSettings(), ...patch }
  if (!next.saveDir) next.saveDir = defaultSaveDir()
  next.micVolume = Math.min(200, Math.max(0, Math.round(next.micVolume)))
  cache = next
  try {
    fs.mkdirSync(app.getPath('userData'), { recursive: true })
    fs.writeFileSync(settingsFile(), JSON.stringify(next, null, 2))
  } catch (err) {
    console.error('Failed to save settings', err)
  }
  return next
}
