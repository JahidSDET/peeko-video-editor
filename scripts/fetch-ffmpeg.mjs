// Downloads the LGPL build of FFmpeg that Peeko ships, verifies its SHA-256
// against the publisher's checksum file, and copies ffmpeg.exe + its DLLs +
// licence into resources/ffmpeg. Run with: npm run fetch-ffmpeg
//
// Why LGPL: the GPL build (e.g. ffmpeg-static) cannot be bundled with a paid,
// closed-source app without GPL obligations, and it encodes with libx264
// (H.264 patent licensing). This build has no GPL parts; Peeko encodes H.264
// with Windows' own Media Foundation encoder instead.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const RELEASE = 'https://github.com/BtbN/FFmpeg-Builds/releases/download/latest'
const ASSET = 'ffmpeg-n9.1-latest-win64-lgpl-shared-9.1.zip'
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..')
const outDir = path.join(root, 'resources', 'ffmpeg')

if (fs.existsSync(path.join(outDir, 'ffmpeg.exe')) && !process.argv.includes('--force')) {
  console.log('FFmpeg already present in resources/ffmpeg (use --force to re-download).')
  process.exit(0)
}

async function download(url) {
  const res = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'peeko-build' } })
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`)
  return Buffer.from(await res.arrayBuffer())
}

console.log(`Downloading ${ASSET} …`)
const [zip, sums] = await Promise.all([download(`${RELEASE}/${ASSET}`), download(`${RELEASE}/checksums.sha256`)])

const expected = sums
  .toString('utf8')
  .split(/\r?\n/)
  .map((l) => l.trim().split(/\s+/))
  .find(([, name]) => name?.replace(/^\*/, '') === ASSET)?.[0]
const actual = createHash('sha256').update(zip).digest('hex')
if (!expected) throw new Error(`No checksum listed for ${ASSET}`)
if (expected.toLowerCase() !== actual) throw new Error(`Checksum mismatch: expected ${expected}, got ${actual}`)
console.log(`SHA-256 verified: ${actual}`)

// Extract into a fresh temp directory, then copy only what Peeko needs.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'peeko-ffmpeg-'))
try {
  const zipPath = path.join(tmp, ASSET)
  fs.writeFileSync(zipPath, zip)
  // Windows' own bsdtar reads zip files (a GNU tar earlier on PATH, e.g. Git Bash's, does not).
  const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar'
  execFileSync(tar, ['-xf', zipPath, '-C', tmp])
  const top = fs.readdirSync(tmp).find((n) => fs.statSync(path.join(tmp, n)).isDirectory())
  if (!top) throw new Error('Unexpected archive layout')
  const bin = path.join(tmp, top, 'bin')

  fs.rmSync(outDir, { recursive: true, force: true })
  fs.mkdirSync(outDir, { recursive: true })
  for (const f of fs.readdirSync(bin)) {
    if (f === 'ffmpeg.exe' || f.toLowerCase().endsWith('.dll')) fs.copyFileSync(path.join(bin, f), path.join(outDir, f))
  }
  const licence = ['LICENSE.txt', 'LICENSE', 'COPYING.LGPLv2.1'].map((n) => path.join(tmp, top, n)).find((p) => fs.existsSync(p))
  if (licence) fs.copyFileSync(licence, path.join(outDir, 'LICENSE.txt'))

  const version = execFileSync(path.join(outDir, 'ffmpeg.exe'), ['-hide_banner', '-version']).toString()
  const config = /configuration: (.*)/.exec(version)?.[1] ?? ''
  if (/--enable-(gpl|nonfree)\b/.test(config)) throw new Error('Refusing to bundle a GPL/nonfree FFmpeg build')
  fs.writeFileSync(
    path.join(outDir, 'SOURCE.txt'),
    [
      'FFmpeg bundled with Peeko',
      `Build: ${ASSET}`,
      `Downloaded from: ${RELEASE}/${ASSET}`,
      `SHA-256: ${actual}`,
      `Version: ${version.split(/\r?\n/)[0]}`,
      `Configuration: ${config}`,
      '',
      `Licence: GNU Lesser General Public License (LGPL) version ${/--enable-version3\b/.test(config) ? '3' : '2.1'} or later. See LICENSE.txt.`,
      'Source code: https://ffmpeg.org/download.html  (build scripts: https://github.com/BtbN/FFmpeg-Builds)',
      'Peeko runs ffmpeg.exe as a separate program; you may replace these files with your own LGPL build.'
    ].join('\n')
  )
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
const v = execFileSync(path.join(outDir, 'ffmpeg.exe'), ['-hide_banner', '-version']).toString()
console.log(`FFmpeg ready in ${path.relative(root, outDir)} (${v.split(/\r?\n/)[0]})`)
