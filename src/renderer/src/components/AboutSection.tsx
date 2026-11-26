import { Info } from 'lucide-react'
import { version as reactVersion } from 'react'
import type { ReactNode } from 'react'
import logo from '../assets/logo.svg'
import { useAppInfo } from '../lib/appInfo'
import { Card } from './ui'

/** Settings → About. Everything except the tech list comes from package.json via IPC. */
export default function AboutSection(): ReactNode {
  const info = useAppInfo()
  const year = new Date().getFullYear()
  // package.json says "Peeko: a lightweight …"; drop the name prefix and capitalise.
  const blurb = (info?.description ?? '').replace(/^[^:]+:\s*/, '')
  const description = blurb ? blurb[0].toUpperCase() + blurb.slice(1) : 'A lightweight screen recorder for Windows.'
  const tech = [
    { label: 'Electron', detail: info?.electron },
    { label: 'React', detail: reactVersion },
    { label: 'TypeScript' },
    { label: 'Vite' },
    { label: 'FFmpeg' }
  ]

  return (
    <Card title="About" icon={<Info size={16} />}>
      <div className="about">
        <img src={logo} alt="" className="about-logo" />
        <div className="about-main">
          <div className="about-title">
            <h2>{info?.name ?? '…'}</h2>
            {info && <span className="version-badge mono">v{info.version}</span>}
          </div>
          <p className="muted">{description}</p>
          <div className="tech-chips" aria-label="Built with">
            {tech.map((t) => (
              <span key={t.label} className="tech-chip">
                {t.label}
                {t.detail && <span className="mono">{t.detail}</span>}
              </span>
            ))}
          </div>
          <p className="about-copy">
            © {year} {info?.author || info?.name}. All rights reserved.
          </p>
        </div>
      </div>
    </Card>
  )
}
