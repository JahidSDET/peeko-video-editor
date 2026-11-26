# Peeko

Peeko is a cute little screen recorder for Windows, built for YouTube tutorials, software demos and educational videos.
Built with Electron, React, TypeScript, Vite and FFmpeg.

## Features

- **Capture**: the entire screen, a single monitor, all monitors combined, or one application window.
- **Audio**: microphone, system audio (Windows loopback), or both mixed. Choose the mic device, set its
  volume (0–200%, adjustable while recording) and watch a live input meter.
- **Controls**: 3/5/10 s countdown, pause/resume, stop, and a live timer with a pulsing recording indicator.
- **Webcam overlay** (off by default): pick a camera and see a live preview. Choose the corner, the shape
  (circle, rectangle or rounded), the size, a border, and a background (soft shadow, dark/light frame or
  Peeko gradient). The overlay is burned into the video, centre-cropped so it is never stretched. If the
  camera disconnects, recording carries on without it.
- **Mouse click highlighting** (off by default): an expanding, fading ring wherever you click, in yellow,
  blue, red, green or a custom colour. Choose small/medium/large, 300/500/800 ms, and a ripple, pulse or
  double animation. Left and right clicks can be switched on separately (right clicks use a dashed ring).
  Clicks are caught by a global mouse hook (`uiohook-napi`) and mapped onto the captured screen or window.
- **Live preview**: when either effect is on, the Record screen shows the real layout. Click the preview to
  try the highlight.
- **Floating control bar**: stays on top while the main window is minimized. It is excluded from the
  capture, so it never appears in your video.
- **Output**: MP4 (H.264 + AAC) at 720p/1080p/1440p (options above the source's native height are
  disabled), 24/30/60 fps, and Low/Medium/High quality.
- **Library**: thumbnails, built-in player, duration, file size and resolution. Rename, delete (to the
  Recycle Bin), show in folder, or open in your default player.
- **Global hotkeys**: `Ctrl+Shift+R` starts or stops, `Ctrl+Shift+P` pauses or resumes. Recording can
  also be controlled from the system tray icon.

## How it works

1. `desktopCapturer` lists screens and windows. The selected source is handed to
   `getDisplayMedia` through `setDisplayMediaRequestHandler`, with `audio: 'loopback'` for system sound.
2. The microphone and system audio are mixed with the Web Audio API (with a gain node for mic volume).
   That mixed track and the video go into **one** `MediaRecorder`, so audio and video share a clock.
   With webcam or click effects on (or "All displays"), the frames are composed on a canvas first
   (`src/renderer/src/lib/compositor.ts`). Without them, the screen track goes straight to the recorder.
3. One-second WebM chunks stream to a temp file through IPC, so memory use stays flat on long recordings.
4. On stop, a bundled **LGPL build of FFmpeg** converts the file to MP4. It scales to fit the target
   resolution without upscaling, outputs constant frame rate, and encodes H.264 (High profile) with
   **Windows' Media Foundation encoder** (`h264_mf`): hardware first, then Windows' software encoder.
   Quality presets map to bitrates scaled by resolution and fps. Audio is resampled against its
   timestamps to prevent drift, and `+faststart` is added. If conversion fails, the raw WebM is kept.

## Development

Full setup, testing and packaging steps: **[HowToSetup.md](HowToSetup.md)**.

```powershell
npm install        # also downloads + verifies the LGPL FFmpeg into resources/ffmpeg
npm run dev        # run with hot reload
npm run typecheck
npm run build      # production bundle in out/
npm run start      # run the production bundle
npm run dist       # Windows installer in release/ (fetches FFmpeg, rebuilds legal files)
npm run legal      # regenerate EULA/privacy txt, installer licence page, third-party notices
npm run fetch-ffmpeg  # re-download the LGPL FFmpeg build
npm run icons      # regenerate app/tray/installer icons from build/icon.svg
```

The Peeko logo's source is [`build/icon.svg`](build/icon.svg). After editing it, run `npm run icons` to regenerate
`build/icon.ico`, `build/icon.png`, `resources/*.png` and the in-app logo.

Requirements: Windows 10 (version 2004) or later, and Node.js 20+.

## Selling Peeko: documents

| Document | File |
| --- | --- |
| End user licence agreement (shown in the installer) | [docs/legal/EULA.md](docs/legal/EULA.md) |
| Privacy policy | [docs/legal/PRIVACY_POLICY.md](docs/legal/PRIVACY_POLICY.md) |
| Terms of sale and refunds | [docs/legal/TERMS_OF_SALE_AND_REFUNDS.md](docs/legal/TERMS_OF_SALE_AND_REFUNDS.md) |
| Third-party licences (generated) | [docs/legal/THIRD_PARTY_LICENSES.md](docs/legal/THIRD_PARTY_LICENSES.md) |
| System requirements | [docs/SYSTEM_REQUIREMENTS.md](docs/SYSTEM_REQUIREMENTS.md) |
| Install / uninstall guide | [docs/INSTALL.md](docs/INSTALL.md) |
| FAQ and troubleshooting | [docs/FAQ.md](docs/FAQ.md) |
| Support | [docs/SUPPORT.md](docs/SUPPORT.md) |
| Changelog | [CHANGELOG.md](CHANGELOG.md) |
| Release checklist: signing, trademark, Paddle/Lemon Squeezy, legal review | [docs/RELEASING.md](docs/RELEASING.md) |

The legal documents are **drafts with `[PLACEHOLDERS]`**. Have a lawyer review them before you sell.

## Project layout

```
src/main/       Electron main process: windows, capture handler, tray, hotkeys, FFmpeg, library
src/preload/    The typed `window.api` bridge
src/shared/     Types and defaults shared by every process
src/renderer/   React UI: Record, Recordings and Settings views, plus the mini bar (#bar)
```

Settings live in `%APPDATA%/Peeko/settings.json`. Recordings save to `Videos\Peeko` by default.
