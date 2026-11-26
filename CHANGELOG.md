# Changelog

All notable changes to Peeko. Versions follow [Semantic Versioning](https://semver.org/):
`MAJOR.MINOR.PATCH`. Update `version` in `package.json` and add a section here for every release.

## [1.0.0] - [RELEASE DATE]

First public release.

### Recording
- Record an entire screen, a single monitor, all monitors at once, or one app window.
- Microphone, system audio, or both, mixed in sync with the video. Choose the microphone, set its volume and watch a live level meter.
- Countdown (off, 3, 5 or 10 s), pause and resume, timer and recording indicator.
- Floating control bar that stays on top and never appears in the video.
- Global shortcuts: Ctrl+Shift+R start/stop, Ctrl+Shift+P pause/resume, plus a tray menu.
- Output: MP4 (H.264 + AAC) at 720p, 1080p or 1440p, 24/30/60 fps, Low/Medium/High quality.
- Videos must be named before recording; names are made safe for Windows automatically.

### Effects
- Optional webcam overlay: four corners, circle/rectangle/rounded shape, three sizes, border and background frame. Recording continues if the camera disconnects.
- Optional mouse click highlighting: five colours plus custom, three sizes, 300/500/800 ms, ripple/pulse/double animations, separate left/right clicks.
- Live preview of the final layout; click it to try the highlight.

### Library
- Recordings page with thumbnails, built-in player, duration, size and resolution.
- Rename, delete (to the Recycle Bin), show in folder, open in your default player.

### App
- Light and dark themes, or follow Windows.
- Responsive layout from 640 × 520 up to full screen.
- How to Use guide with seven illustrated steps.
- Settings: save location, minimise on record, hide app from recordings, About.
- Licence agreement, privacy policy and open-source licences available offline in Settings → About.

### Under the hood
- Converts with an LGPL build of FFmpeg and Windows' built-in H.264 encoder (hardware-accelerated when available).
- If conversion fails, the raw recording is kept so nothing is lost.
- Works fully offline: no telemetry, tracking or automatic network access.
