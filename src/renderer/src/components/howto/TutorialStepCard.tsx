import { ArrowRight, Check } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import TutorialIllustration, { ILLUSTRATION_ACCENT, type IllustrationName } from './TutorialIllustration'

export interface TutorialStep {
  title: string
  illustration: IllustrationName
  illustrationLabel: string
  intro: string
  points: ReactNode[]
  optional?: boolean
  note?: string
  action?: { label: string; onClick: () => void }
}

export default function TutorialStepCard({ step, index }: { step: TutorialStep; index: number }): ReactNode {
  const accent = ILLUSTRATION_ACCENT[step.illustration]
  return (
    <article className="step-card" style={{ '--step-accent': accent } as CSSProperties}>
      <div className="step-art">
        <TutorialIllustration name={step.illustration} label={step.illustrationLabel} />
        <span className="step-number" aria-label={`Step ${index + 1}`}>
          {index + 1}
        </span>
      </div>
      <div className="step-body">
        <div className="step-title-row">
          <h2>{step.title}</h2>
          {step.optional && <span className="step-tag">Optional</span>}
        </div>
        <p className="step-intro">{step.intro}</p>
        <ul className="step-points">
          {step.points.map((p, i) => (
            <li key={i}>
              <span className="step-check" aria-hidden="true">
                <Check size={12} strokeWidth={3} />
              </span>
              <span>{p}</span>
            </li>
          ))}
        </ul>
        {step.note && <p className="step-note">{step.note}</p>}
        {step.action && (
          <button type="button" className="step-action" onClick={step.action.onClick}>
            {step.action.label} <ArrowRight size={14} />
          </button>
        )}
      </div>
    </article>
  )
}
