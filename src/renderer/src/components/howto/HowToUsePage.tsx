import { BookOpen, Clock3, Keyboard, Sparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import { useAppInfo } from '../../lib/appInfo'
import TutorialStepCard, { type TutorialStep } from './TutorialStepCard'

type Destination = 'record' | 'library' | 'settings'

/** Beginner guide: seven illustrated steps from setup to finding the finished MP4. */
export default function HowToUsePage({ onNavigate }: { onNavigate: (to: Destination) => void }): ReactNode {
  const info = useAppInfo()
  const name = info?.name ?? 'the app'
  const go = (to: Destination, label: string): TutorialStep['action'] => ({ label, onClick: () => onNavigate(to) })

  const steps: TutorialStep[] = [
    {
      title: 'Configure your recording',
      illustration: 'configure',
      illustrationLabel: 'A monitor showing recording settings',
      intro: 'Decide what to capture and how the video should look.',
      points: [
        <>
          On <b>Record</b>, pick a <b>Screen</b> or switch to <b>Windows</b> to record a single app.
        </>,
        <>
          Under <b>Output</b>, choose the resolution: <b>720p</b>, <b>1080p</b> or <b>1440p</b>.
        </>,
        <>
          Pick a frame rate. <b>30 fps</b> suits most tutorials; <b>60 fps</b> is smoother for fast motion.
        </>,
        <>
          Change where videos are saved in <b>Settings → Save location</b>.
        </>
      ],
      action: go('record', 'Open Record')
    },
    {
      title: 'Configure audio',
      illustration: 'audio',
      illustrationLabel: 'A microphone and speaker with sound waves',
      intro: 'Record your voice, your computer’s sound, or both together.',
      points: [
        <>
          Turn <b>Microphone</b> on or off, and choose your mic from the list.
        </>,
        <>
          Turn <b>System audio</b> on to capture sounds playing on your computer.
        </>,
        <>
          Test before you start: speak and watch the <b>level meter</b> light up. Keep it out of the red.
        </>,
        <>Adjust the volume slider until your voice sits comfortably in the green.</>
      ],
      action: go('record', 'Check my audio')
    },
    {
      title: 'Add a webcam overlay',
      illustration: 'webcam',
      illustrationLabel: 'A screen with a small round webcam bubble in the corner',
      intro: 'Put your face in a corner of the video to make tutorials more personal.',
      optional: true,
      points: [
        <>
          Switch on <b>Webcam</b> and choose your camera.
        </>,
        <>
          Check the live picture in the card and in the <b>Live preview</b>.
        </>,
        <>
          Pick a <b>corner</b>, a <b>shape</b> and a <b>size</b>, and optionally add a border or background frame.
        </>
      ],
      note: 'The webcam is optional. If it is off or unplugged, your screen still records normally.',
      action: go('record', 'Set up webcam')
    },
    {
      title: 'Highlight mouse clicks',
      illustration: 'click',
      illustrationLabel: 'A mouse pointer with colourful rings around a click',
      intro: 'A coloured ring appears wherever you click, so viewers can follow your demo.',
      optional: true,
      points: [
        <>
          Switch on <b>Mouse effects</b>.
        </>,
        <>
          Choose a <b>colour</b> (yellow, blue, red, green or your own) and a <b>size</b>.
        </>,
        <>
          Turn <b>left-click</b> and <b>right-click</b> highlights on separately. Right clicks show a dashed ring.
        </>,
        <>Click the Live preview to try it before recording.</>
      ],
      action: go('record', 'Try click effects')
    },
    {
      title: 'Start recording',
      illustration: 'start',
      illustrationLabel: 'A monitor with a large red record button',
      intro: 'Name your video, press the big red button, and start showing your work.',
      points: [
        <>
          Type a <b>Video name</b>, then click <b>Start recording</b> (or press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd>).
        </>,
        <>If you set a countdown, wait for 3, 2, 1.</>,
        <>
          {name} hides itself and leaves a small control bar on top. That bar never appears in your video.
        </>,
        <>Keep an eye on the timer in the control bar while you demonstrate.</>
      ],
      action: go('record', 'Go to Record')
    },
    {
      title: 'Pause, resume and stop',
      illustration: 'controls',
      illustrationLabel: 'Recording controls with pause, play and stop buttons',
      intro: 'Take a break without ending the video, then finish when you are done.',
      points: [
        <>
          <b>Pause</b> from the control bar or with <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd>. Nothing is recorded while
          paused.
        </>,
        <>Press the same button or shortcut again to resume.</>,
        <>
          Click the red <b>Stop</b> button when you are finished. {name} then saves your MP4.
        </>
      ]
    },
    {
      title: 'Find and play your recording',
      illustration: 'library',
      illustrationLabel: 'A video file with a play button',
      intro: 'Every video you make is collected in one place.',
      points: [
        <>
          Open <b>Recordings</b> to see all your videos. The newest one opens automatically after saving.
        </>,
        <>Click any video to preview it in the built-in player.</>,
        <>
          Use the <b>pencil</b> to rename it, or <b>Show in folder</b> to open where it is saved.
        </>,
        <>
          Click <b>Open in player</b> to play the MP4 in your usual video app, ready to upload.
        </>
      ],
      action: go('library', 'Open Recordings')
    }
  ]

  return (
    <div className="howto-view">
      <header className="howto-hero">
        <div className="hero-icon">
          <BookOpen size={26} />
        </div>
        <div className="hero-text">
          <h1>How to use {name}</h1>
          <p className="muted">Make your first tutorial video in seven simple steps.</p>
        </div>
        <div className="hero-chips">
          <span className="chip">
            <Clock3 size={14} /> About 1 minute to set up
          </span>
          <span className="chip">
            <Sparkles size={14} /> Steps 3 and 4 are optional
          </span>
        </div>
      </header>

      <div className="steps-grid">
        {steps.map((s, i) => (
          <TutorialStepCard key={s.title} step={s} index={i} />
        ))}
      </div>

      <section className="howto-shortcuts">
        <div className="shortcuts-title">
          <Keyboard size={18} />
          <div>
            <h2>Keyboard shortcuts</h2>
            <p className="muted">They work everywhere, even while {name} is minimized.</p>
          </div>
        </div>
        <dl>
          <div>
            <dt>Start / stop recording</dt>
            <dd>
              <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>R</kbd>
            </dd>
          </div>
          <div>
            <dt>Pause / resume</dt>
            <dd>
              <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd>
            </dd>
          </div>
        </dl>
      </section>
    </div>
  )
}
