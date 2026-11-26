import type { ReactNode } from 'react'
import { useAppInfo } from '../lib/appInfo'

/** Small "Peeko v1.0.0" label. Name and version come from package.json via IPC. */
export default function ApplicationVersion({ className = '' }: { className?: string }): ReactNode {
  const info = useAppInfo()
  if (!info) return <span className={`app-version ${className}`} aria-hidden="true">&nbsp;</span>
  return (
    <span className={`app-version ${className}`} title={`${info.name} version ${info.version}`}>
      <span className="app-version-name">{info.name} </span>
      <span className="mono">v{info.version}</span>
    </span>
  )
}
