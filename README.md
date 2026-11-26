# Peeko

Peeko is a cute little screen recorder for Windows, built for YouTube tutorials, software demos and educational videos.
Built with Electron, React, TypeScript, Vite and FFmpeg.

## Features

- **Capture**: the entire screen, a single monitor, all monitors combined, or one application window.
- **Audio**: microphone, system audio (Windows loopback), or both mixed. Choose the mic device, set its
  volume (0–200%, adjustable while recording) and watch a live input meter.
- **Controls**: 3/5/10 s countdown, pause/resume, stop, and a live timer with a pulsing recording indicator.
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
3. One-second WebM chunks stream to a temp file through IPC, so memory use stays flat on long recordings.
4. On stop, FFmpeg converts the file to MP4. It scales to fit the target resolution without upscaling,
   outputs constant frame rate, uses CRF quality, resamples audio against its timestamps to prevent
   drift, and adds `+faststart`. If conversion fails, the raw WebM is kept in your save folder.

## Development

```powershell
npm install
npm run dev        # run with hot reload
npm run typecheck
npm run build      # production bundle in out/
npm run start      # run the production bundle
npm run dist       # Windows installer in release/
npm run icons      # regenerate app/tray/installer icons from build/icon.svg
```

The Peeko logo's source is [`build/icon.svg`](build/icon.svg). After editing it, run `npm run icons` to regenerate
`build/icon.ico`, `build/icon.png`, `resources/*.png` and the in-app logo.

Requirements: Windows 10 (version 2004) or later, and Node.js 20+. FFmpeg is bundled through `ffmpeg-static`.

## Project layout

```
src/main/       Electron main process: windows, capture handler, tray, hotkeys, FFmpeg, library
src/preload/    The typed `window.api` bridge
src/shared/     Types and defaults shared by every process
src/renderer/   React UI: Record, Recordings and Settings views, plus the mini bar (#bar)
```

Settings live in `%APPDATA%/Peeko/settings.json`. Recordings save to `Videos\Peeko` by default.
