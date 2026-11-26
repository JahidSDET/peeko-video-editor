import type { ReactNode } from 'react'

// Hand-drawn SVG illustrations for the How to Use guide. One shared style:
// soft tinted backdrop, white objects with a dark 3px outline, and one accent
// colour per step. A few gentle CSS animations (see .ill-* in styles.css).

export type IllustrationName = 'configure' | 'audio' | 'webcam' | 'click' | 'start' | 'controls' | 'library'

export const ILLUSTRATION_ACCENT: Record<IllustrationName, string> = {
  configure: '#7C8CFF',
  audio: '#3DDC97',
  webcam: '#FF6F91',
  click: '#FFD43B',
  start: '#FF4D5E',
  controls: '#FFB84D',
  library: '#4DABF7'
}

const INK = '#1B1E2B'
const PAPER = '#FFFFFF'
const MIST = '#EEF0FA'
const line = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }

function Backdrop({ id, accent }: { id: string; accent: string }): ReactNode {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={accent} stopOpacity="0.34" />
          <stop offset="1" stopColor={accent} stopOpacity="0.08" />
        </linearGradient>
      </defs>
      <rect width="220" height="140" rx="16" fill={`url(#${id}-bg)`} />
      <circle cx="26" cy="118" r="30" fill={accent} opacity="0.14" />
      <circle cx="200" cy="18" r="22" fill={accent} opacity="0.16" />
      <circle cx="190" cy="120" r="6" fill={accent} opacity="0.5" />
      <circle cx="30" cy="22" r="4" fill={accent} opacity="0.6" />
    </>
  )
}

/** Desktop monitor frame shared by several illustrations. */
function Monitor({ children, screen = MIST }: { children?: ReactNode; screen?: string }): ReactNode {
  return (
    <g>
      <path d="M100 98 h20 l4 12 h-28 z" fill={PAPER} {...line} />
      <rect x="84" y="108" width="52" height="7" rx="3.5" fill={INK} />
      <rect x="50" y="20" width="120" height="80" rx="9" fill={PAPER} {...line} />
      <rect x="58" y="28" width="104" height="58" rx="5" fill={screen} />
      {children}
    </g>
  )
}

function Configure(): ReactNode {
  const a = ILLUSTRATION_ACCENT.configure
  return (
    <>
      <Backdrop id="cfg" accent={a} />
      <Monitor>
        {/* chosen source */}
        <rect x="64" y="34" width="40" height="26" rx="4" fill={a} opacity="0.85" />
        <rect x="64" y="34" width="40" height="26" rx="4" fill="none" stroke={INK} strokeWidth="2" />
        <rect x="69" y="39" width="18" height="3" rx="1.5" fill={PAPER} />
        <rect x="69" y="45" width="28" height="3" rx="1.5" fill={PAPER} opacity="0.7" />
        {/* resolution chips */}
        <rect x="64" y="67" width="26" height="12" rx="6" fill={PAPER} stroke={INK} strokeWidth="1.5" />
        <rect x="93" y="67" width="26" height="12" rx="6" fill={a} stroke={INK} strokeWidth="1.5" />
        <rect x="122" y="67" width="26" height="12" rx="6" fill={PAPER} stroke={INK} strokeWidth="1.5" />
        {/* sliders */}
        <line x1="112" y1="40" x2="154" y2="40" stroke={INK} strokeWidth="2.5" strokeLinecap="round" opacity="0.35" />
        <line x1="112" y1="40" x2="140" y2="40" stroke={a} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="140" cy="40" r="4.5" fill={PAPER} stroke={INK} strokeWidth="2" />
        <line x1="112" y1="53" x2="154" y2="53" stroke={INK} strokeWidth="2.5" strokeLinecap="round" opacity="0.35" />
        <line x1="112" y1="53" x2="124" y2="53" stroke={a} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="124" cy="53" r="4.5" fill={PAPER} stroke={INK} strokeWidth="2" />
      </Monitor>
      {/* gear badge */}
      <g className="ill-spin" style={{ transformOrigin: '170px 98px' }}>
        <circle cx="170" cy="98" r="13" fill="none" stroke={INK} strokeWidth="8" strokeDasharray="4.6 5.6" />
        <circle cx="170" cy="98" r="11" fill={a} {...line} />
        <circle cx="170" cy="98" r="4" fill={PAPER} stroke={INK} strokeWidth="2" />
      </g>
      {/* folder badge = save location */}
      <path d="M32 92 h12 l4 4 h16 a3 3 0 0 1 3 3 v16 a3 3 0 0 1 -3 3 h-32 a3 3 0 0 1 -3 -3 v-20 a3 3 0 0 1 3 -3 z" fill="#FFD43B" {...line} />
    </>
  )
}

function Audio(): ReactNode {
  const a = ILLUSTRATION_ACCENT.audio
  const bars = [14, 26, 40, 22, 34, 46, 28, 18, 32, 12]
  return (
    <>
      <Backdrop id="aud" accent={a} />
      {/* microphone */}
      <path d="M33 62 a22 22 0 0 0 44 0" fill="none" {...line} />
      <line x1="55" y1="84" x2="55" y2="100" {...line} />
      <line x1="42" y1="102" x2="68" y2="102" {...line} />
      <rect x="41" y="24" width="28" height="50" rx="14" fill={PAPER} {...line} />
      <path d="M41 44 h28 M41 52 h28 M41 60 h28" stroke={INK} strokeWidth="2" opacity="0.35" />
      <circle cx="55" cy="34" r="3" fill={a} />
      {/* waveform */}
      {bars.map((h, i) => (
        <rect
          key={i}
          className="ill-wave"
          style={{ animationDelay: `${i * 0.09}s`, transformOrigin: `${90 + i * 5}px 66px` }}
          x={88 + i * 5}
          y={66 - h / 2}
          width="3.4"
          height={h}
          rx="1.7"
          fill={i % 3 === 1 ? INK : a}
        />
      ))}
      {/* speaker */}
      <rect x="148" y="30" width="44" height="76" rx="9" fill={PAPER} {...line} />
      <circle cx="170" cy="50" r="7" fill={a} stroke={INK} strokeWidth="2.5" />
      <circle cx="170" cy="82" r="15" fill={a} {...line} />
      <circle cx="170" cy="82" r="5.5" fill={INK} />
      <path d="M198 70 q6 12 0 24 M204 64 q10 18 0 36" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
    </>
  )
}

function Webcam(): ReactNode {
  const a = ILLUSTRATION_ACCENT.webcam
  return (
    <>
      <Backdrop id="cam" accent={a} />
      <defs>
        <linearGradient id="cam-face" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FF8A7A" />
          <stop offset="0.55" stopColor="#FF5C8A" />
          <stop offset="1" stopColor="#7C6CFF" />
        </linearGradient>
      </defs>
      <Monitor>
        <rect x="58" y="28" width="104" height="9" rx="4" fill={INK} opacity="0.12" />
        <rect x="64" y="44" width="50" height="5" rx="2.5" fill={INK} opacity="0.3" />
        <rect x="64" y="54" width="38" height="5" rx="2.5" fill={INK} opacity="0.18" />
        <rect x="64" y="64" width="44" height="5" rx="2.5" fill={INK} opacity="0.18" />
        <rect x="64" y="74" width="30" height="5" rx="2.5" fill={INK} opacity="0.18" />
        {/* the overlay bubble */}
        <circle cx="142" cy="68" r="17" fill="url(#cam-face)" stroke={PAPER} strokeWidth="3.5" />
        <circle cx="142" cy="68" r="19" fill="none" stroke={INK} strokeWidth="2" />
        <ellipse cx="136.5" cy="66" rx="2.6" ry="3.2" fill={INK} />
        <ellipse cx="147.5" cy="66" rx="2.6" ry="3.2" fill={INK} />
        <path d="M138 73 q4 3.5 8 0" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      </Monitor>
      {/* webcam on top of the monitor */}
      <rect x="94" y="8" width="32" height="14" rx="7" fill={INK} />
      <circle cx="110" cy="15" r="4" fill={a} />
      <circle className="ill-blink" cx="121" cy="15" r="1.8" fill="#3DDC97" />
    </>
  )
}

function Click(): ReactNode {
  const a = ILLUSTRATION_ACCENT.click
  return (
    <>
      <Backdrop id="clk" accent={a} />
      <circle className="ill-ripple" style={{ transformOrigin: '100px 62px' }} cx="100" cy="62" r="40" fill="none" stroke={a} strokeWidth="4" />
      <circle className="ill-ripple delay" style={{ transformOrigin: '100px 62px' }} cx="100" cy="62" r="40" fill="none" stroke={a} strokeWidth="4" />
      <circle cx="100" cy="62" r="22" fill={a} opacity="0.35" />
      <circle cx="100" cy="62" r="7" fill={a} stroke={INK} strokeWidth="2" />
      {/* sparkles */}
      <path d="M60 30 l6 6 M140 26 l-5 7 M150 88 l-7 -3 M52 84 l7 -3" stroke={INK} strokeWidth="3" strokeLinecap="round" opacity="0.55" />
      {/* pointer */}
      <path d="M100 62 L100 112 L111.5 100.5 L120 120 L130.5 115.5 L122 96 L138 96 Z" fill={PAPER} {...line} />
      {/* second, right-click style dashed ring */}
      <circle cx="170" cy="40" r="15" fill="none" stroke="#4DABF7" strokeWidth="3.5" strokeDasharray="6 4" />
      <circle cx="170" cy="40" r="4" fill="#4DABF7" />
    </>
  )
}

function Start(): ReactNode {
  const a = ILLUSTRATION_ACCENT.start
  return (
    <>
      <Backdrop id="rec" accent={a} />
      <Monitor>
        <rect x="64" y="33" width="30" height="12" rx="6" fill={a} />
        <circle cx="71" cy="39" r="2.4" fill={PAPER} />
        <text x="76" y="42.2" fontSize="7.5" fontWeight="800" fill={PAPER} fontFamily="Segoe UI, sans-serif">
          REC
        </text>
        <rect x="124" y="33" width="32" height="12" rx="6" fill={INK} />
        <text x="129" y="42" fontSize="7.5" fontWeight="700" fill={PAPER} fontFamily="Cascadia Mono, Consolas, monospace">
          00:12
        </text>
        <circle className="ill-ripple slow" style={{ transformOrigin: '110px 64px' }} cx="110" cy="64" r="20" fill="none" stroke={a} strokeWidth="4" />
        <circle className="ill-pulse" style={{ transformOrigin: '110px 64px' }} cx="110" cy="64" r="15" fill={a} stroke={INK} strokeWidth="3" />
        <circle cx="105" cy="59" r="4" fill={PAPER} opacity="0.55" />
      </Monitor>
      {/* "3, 2, 1" countdown bubble */}
      <circle cx="176" cy="100" r="14" fill={PAPER} {...line} />
      <text x="171.5" y="105.5" fontSize="15" fontWeight="800" fill={INK} fontFamily="Segoe UI, sans-serif">
        3
      </text>
    </>
  )
}

function Controls(): ReactNode {
  const a = ILLUSTRATION_ACCENT.controls
  return (
    <>
      <Backdrop id="ctl" accent={a} />
      <rect x="84" y="16" width="52" height="20" rx="10" fill={INK} />
      <circle className="ill-blink" cx="95" cy="26" r="3.2" fill="#FF4D5E" />
      <text x="102" y="30" fontSize="10" fontWeight="700" fill={PAPER} fontFamily="Cascadia Mono, Consolas, monospace">
        12:48
      </text>
      <rect x="26" y="50" width="168" height="50" rx="25" fill={PAPER} {...line} />
      {/* pause */}
      <circle cx="68" cy="75" r="17" fill={a} {...line} />
      <rect x="61.5" y="67" width="4.5" height="16" rx="1.5" fill={INK} />
      <rect x="70" y="67" width="4.5" height="16" rx="1.5" fill={INK} />
      {/* resume */}
      <circle cx="110" cy="75" r="17" fill="#3DDC97" {...line} />
      <path d="M105 66 L119 75 L105 84 Z" fill={INK} strokeLinejoin="round" stroke={INK} strokeWidth="1.5" />
      {/* stop */}
      <circle cx="152" cy="75" r="17" fill="#FF4D5E" {...line} />
      <rect x="145" y="68" width="14" height="14" rx="2.5" fill={PAPER} />
      <path d="M58 112 h104" stroke={INK} strokeWidth="3" strokeLinecap="round" opacity="0.15" />
    </>
  )
}

function Library(): ReactNode {
  const a = ILLUSTRATION_ACCENT.library
  return (
    <>
      <Backdrop id="lib" accent={a} />
      {/* film strip behind */}
      <g transform="rotate(12 168 74)">
        <rect x="146" y="40" width="44" height="66" rx="6" fill={a} opacity="0.55" {...line} />
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <rect x="150" y={46 + i * 12} width="5" height="6" rx="1" fill={PAPER} />
            <rect x="181" y={46 + i * 12} width="5" height="6" rx="1" fill={PAPER} />
          </g>
        ))}
      </g>
      {/* video file */}
      <path d="M66 16 h50 l24 24 v80 a6 6 0 0 1 -6 6 h-68 a6 6 0 0 1 -6 -6 v-98 a6 6 0 0 1 6 -6 z" fill={PAPER} {...line} />
      <path d="M116 16 v18 a6 6 0 0 0 6 6 h18" fill={MIST} {...line} />
      <circle className="ill-pulse soft" style={{ transformOrigin: '100px 74px' }} cx="100" cy="74" r="20" fill={a} {...line} />
      <path d="M94 64 L110 74 L94 84 Z" fill={PAPER} stroke={PAPER} strokeWidth="2" strokeLinejoin="round" />
      <rect x="74" y="104" width="32" height="13" rx="4" fill={INK} />
      <text x="78.5" y="113.8" fontSize="8.5" fontWeight="800" fill={PAPER} fontFamily="Segoe UI, sans-serif">
        MP4
      </text>
      {/* rename pencil */}
      <g transform="rotate(-35 40 100)">
        <rect x="22" y="94" width="34" height="11" rx="2" fill="#FFD43B" {...line} />
        <path d="M56 94 l10 5.5 l-10 5.5 z" fill={PAPER} {...line} />
      </g>
    </>
  )
}

const DRAWINGS: Record<IllustrationName, () => ReactNode> = {
  configure: Configure,
  audio: Audio,
  webcam: Webcam,
  click: Click,
  start: Start,
  controls: Controls,
  library: Library
}

export default function TutorialIllustration({ name, label }: { name: IllustrationName; label: string }): ReactNode {
  const Drawing = DRAWINGS[name]
  return (
    <svg className="tutorial-illustration" viewBox="0 0 220 140" role="img" aria-label={label}>
      <Drawing />
    </svg>
  )
}
