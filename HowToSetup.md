# How to set up Peeko

Build, run, test and package Peeko from source. If you only want to **use** Peeko, you don't need any
of this: run the installer (`Peeko-Setup-<version>.exe`) instead. See [docs/INSTALL.md](docs/INSTALL.md).

## 1. Requirements

| Tool | Version | Notes |
| --- | --- | --- |
| Windows | 10 (version 2004) or later, 64-bit | Peeko is Windows-only; it uses Windows audio loopback and the Media Foundation H.264 encoder |
| [Node.js](https://nodejs.org) | **22.12.0 or newer** (22 LTS recommended) | Includes npm. Required by Electron 45 and electron-vite 6 |
| [Git](https://git-scm.com) | any recent version | To clone the repository |
| Internet connection | for the first `npm install` | Downloads npm packages, Electron and the LGPL FFmpeg build (~74 MB) |

You do **not** need Visual Studio or C++ build tools: the native modules (`uiohook-napi`, `koffi`)
ship pre-built binaries for Windows x64.

Check your Node version:

```powershell
node -v
```

## 2. Get the code

The repository is private, so the owner must first invite you on GitHub
(**Settings → Collaborators → Add people**). Accept the invite, then:

```powershell
git clone https://github.com/JahidSDET/peeko-video-editor.git
cd peeko-video-editor
```

## 3. Install dependencies

```powershell
npm install
```

This also runs `scripts/fetch-ffmpeg.mjs`, which:

1. downloads the LGPL build of FFmpeg from [BtbN/FFmpeg-Builds](https://github.com/BtbN/FFmpeg-Builds),
2. verifies its SHA-256 against the publisher's checksum file,
3. refuses any GPL/nonfree build, and
4. copies `ffmpeg.exe`, its DLLs and licence into `resources/ffmpeg/` (git-ignored).

If that step fails (no internet, proxy, GitHub outage), run it again later with `npm run fetch-ffmpeg`.
Peeko still starts without FFmpeg, but saving a recording as MP4 will fail.

## 4. Run in development

```powershell
npm run dev
```

Peeko opens with hot reload: edits to the React UI refresh instantly, and changes to the main process
restart the app. Only one copy of Peeko can run at a time, so close any installed Peeko first.

## 5. Test

There is no automated test suite yet. Before committing or releasing:

**Type-check** both the main/preload code and the React UI:

```powershell
npm run typecheck
```

**Production build** (catches bundling problems):

```powershell
npm run build
npm run start   # runs the production build
```

**Manual check** (about 5 minutes):

- [ ] Record the entire screen and a single window, with microphone and system audio on. Pause, resume, stop.
- [ ] Turn on the webcam overlay and mouse click highlighting; record and check both appear in the saved MP4.
- [ ] On the Recordings page: play, rename, show in folder and delete a recording.
- [ ] Switch light/dark theme; resize the window from small to full screen on every page.
- [ ] Settings → About: version is correct, and the legal document links open.

## 6. Package the Windows installer

```powershell
npm run dist
```

This fetches FFmpeg if needed, regenerates the legal files (`npm run legal`), builds the app and creates
`release/Peeko-Setup-<version>.exe`, an NSIS installer with a licence-agreement page.

The installer is **unsigned** unless signing is configured, so Windows SmartScreen will warn users.
Signing (Azure Trusted Signing, or a certificate) turns on automatically when its environment
variables are set; see [docs/CODE_SIGNING.md](docs/CODE_SIGNING.md). Never commit certificates,
secrets or passwords.

## 6b. Website

The marketing website lives in `website/src` and is published to GitHub Pages
(repository `JahidSDET/peeko-website`) at **https://peeko.flowgenius.tech**. The domain is a DNS
`CNAME` record `peeko → jahidsdet.github.io` at Hostinger, plus the `CNAME` file the build writes
automatically. Don't remove either, or the site falls back to GitHub's address.

```powershell
npm run site           # build into website/dist (legal pages come from docs/legal)
npm run publish-site   # build and push to GitHub Pages
```

Paste your Paddle checkout link into `CONFIG.checkoutUrl` in `website/src/assets/site.js` once Paddle
approves you; until then the Buy buttons lead to a "get notified" contact page. See [docs/RELEASING.md](docs/RELEASING.md) for the full release
checklist (signing, versioning, legal review, payment provider).

## 7. All scripts

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies and fetch the LGPL FFmpeg |
| `npm run dev` | Run with hot reload |
| `npm run typecheck` | Type-check the main process and the UI |
| `npm run build` | Production build into `out/` |
| `npm run start` | Run the production build |
| `npm run dist` | Build the Windows installer into `release/` |
| `npm run legal` | Regenerate EULA/privacy text files, installer licence page and third-party notices from `docs/legal/` |
| `npm run fetch-ffmpeg` | Re-download the LGPL FFmpeg build |
| `npm run icons` | Regenerate app, tray and installer icons from `build/icon.svg` |
| `npm run site` | Build the website into `website/dist` |
| `npm run publish-site` | Build and publish the website to GitHub Pages |

## 8. Where things are

| Path | Contents |
| --- | --- |
| `src/main/` | Electron main process: windows, screen capture, tray, hotkeys, click tracking, FFmpeg, recordings library |
| `src/preload/` | The secure `window.api` bridge between the UI and the main process |
| `src/renderer/` | React UI: Record, Recordings, How to Use and Settings pages, plus the floating control bar |
| `src/shared/` | Types and defaults shared by every part of the app |
| `scripts/` | FFmpeg download, legal-file generation, icon generation |
| `docs/` | Legal drafts, FAQ, system requirements, install guide, release checklist |
| `resources/` | Icons, generated legal files, and (after `npm install`) FFmpeg |

Settings are stored in `%APPDATA%\Peeko\settings.json`, recordings in `Videos\Peeko` by default.
There is no database and no server.

## 9. Troubleshooting

| Problem | Fix |
| --- | --- |
| `npm install` warns about the Node version, or the build fails with syntax errors | Install Node.js 22.12.0 or newer, delete `node_modules`, run `npm install` again |
| "FFmpeg is missing" when saving a recording | Run `npm run fetch-ffmpeg` |
| FFmpeg download fails behind a proxy | Set `HTTPS_PROXY`, or download `ffmpeg-n9.0-latest-win64-lgpl-shared-9.0.zip` from BtbN/FFmpeg-Builds manually and copy `bin\ffmpeg.exe` and the `.dll` files into `resources\ffmpeg\` |
| `npm run dev` opens nothing, or focuses an old window | Another Peeko (installed or dev) is already running; close it first |
| Saving fails on Windows "N" editions | Install Microsoft's free Media Feature Pack (needed for the H.264 encoder) |
| Antivirus flags `uiohook-napi` | It's the global mouse hook used for click highlighting; allow it, or turn mouse effects off |
