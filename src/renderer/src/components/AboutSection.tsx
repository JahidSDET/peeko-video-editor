import { FileText, Info, Scale, ShieldCheck, Receipt } from 'lucide-react'
import { version as reactVersion } from 'react'
import type { ReactNode } from 'react'
import type { LegalDoc } from '../../../shared/types'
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
          <div className="legal-links" aria-label="Legal">
            {(
              [
                { doc: 'EULA', label: 'Licence agreement', icon: <Scale size={14} /> },
                { doc: 'PRIVACY_POLICY', label: 'Privacy policy', icon: <ShieldCheck size={14} /> },
                { doc: 'TERMS_OF_SALE_AND_REFUNDS', label: 'Terms & refunds', icon: <Receipt size={14} /> },
                { doc: 'THIRD_PARTY_NOTICES', label: 'Open-source licences', icon: <FileText size={14} /> }
              ] as { doc: LegalDoc; label: string; icon: ReactNode }[]
            ).map((l) => (
              <button key={l.doc} type="button" className="btn ghost sm" onClick={() => void window.api.openLegal(l.doc)}>
                {l.icon} {l.label}
              </button>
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
