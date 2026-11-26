// Builds the legal files Peeko ships:
//   resources/legal/EULA.txt, PRIVACY_POLICY.txt   (from docs/legal/*.md)
//   resources/legal/THIRD_PARTY_NOTICES.txt        (every shipped package + FFmpeg + Electron)
//   build/license.txt                              (EULA page in the installer)
//   docs/legal/THIRD_PARTY_LICENSES.md             (readable summary table)
// Run with: npm run legal   (also part of npm run dist)
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..')
const out = path.join(root, 'resources', 'legal')
fs.mkdirSync(out, { recursive: true })

/** Light Markdown → plain text, so it reads well in Notepad and the installer. */
function mdToText(md) {
  return md
    .replace(/^> ?/gm, '')
    .replace(/^#{1,6}\s*(.*)$/gm, (_, t) => `${t}\n${'-'.repeat(Math.min(t.length, 70))}`)
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)')
    .replace(/^\|(.+)\|$/gm, (row) => (/^\|[\s-|]+\|$/.test(row) ? '' : row.split('|').slice(1, -1).map((c) => c.trim()).join('  |  ')))
    .replace(/\n{3,}/g, '\n\n')
    .trim() + '\n'
}

const BOM = '﻿' // NSIS reads UTF-8 text files reliably with a BOM
for (const [src, dest] of [
  ['EULA.md', 'EULA.txt'],
  ['PRIVACY_POLICY.md', 'PRIVACY_POLICY.txt'],
  ['TERMS_OF_SALE_AND_REFUNDS.md', 'TERMS_OF_SALE_AND_REFUNDS.txt']
]) {
  const text = mdToText(fs.readFileSync(path.join(root, 'docs', 'legal', src), 'utf8'))
  fs.writeFileSync(path.join(out, dest), BOM + text.replace(/\n/g, '\r\n'))
  if (dest === 'EULA.txt') fs.writeFileSync(path.join(root, 'build', 'license.txt'), BOM + text.replace(/\n/g, '\r\n'))
}

// ---------------------------------------------------------------- third-party notices

const LICENSE_FILE = /^(licen[cs]e|copying|notice)(\.(md|txt|markdown))?$/i

function packageNotice(dir) {
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'))
  const licence = typeof pkg.license === 'string' ? pkg.license : pkg.license?.type ?? (pkg.licenses ?? []).map((l) => l.type).join(' OR ')
  const files = fs.readdirSync(dir).filter((f) => LICENSE_FILE.test(f))
  const text = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8').trim()).join('\n\n')
  const repo = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url
  return { name: pkg.name, version: pkg.version, licence: licence || 'UNKNOWN', repo: repo ?? pkg.homepage ?? '', text }
}

// Everything installed as a production dependency ships inside the app
// (main-process modules) or is bundled into the renderer.
const parseable = execSync('npm ls --omit=dev --all --parseable', { cwd: root })
  .toString()
  .split(/\r?\n/)
  .filter((p) => p && path.resolve(p) !== root)

const seen = new Map()
for (const dir of [...parseable, path.join(root, 'node_modules', 'electron')]) {
  if (!fs.existsSync(path.join(dir, 'package.json'))) continue
  const n = packageNotice(dir)
  seen.set(`${n.name}@${n.version}`, n)
}
const packages = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))
// Platform sub-packages (e.g. @koromix/koffi-win32-x64) often omit the licence
// file; reuse the text from the main package of the same project.
for (const p of packages.filter((x) => !x.text)) {
  const base = p.name.replace(/^@[^/]+\//, '').split('-')[0]
  const sibling = packages.find((x) => x.text && x.name === base)
  if (sibling) p.text = `${sibling.text}

(Licence text from the ${sibling.name} package, same project.)`
}
const missingText = packages.filter((p) => !p.text)

const ffmpegDir = path.join(root, 'resources', 'ffmpeg')
const ffmpegSource = fs.existsSync(path.join(ffmpegDir, 'SOURCE.txt')) ? fs.readFileSync(path.join(ffmpegDir, 'SOURCE.txt'), 'utf8').trim() : 'FFmpeg (run npm run fetch-ffmpeg)'
const ffmpegLicence = fs.existsSync(path.join(ffmpegDir, 'LICENSE.txt')) ? fs.readFileSync(path.join(ffmpegDir, 'LICENSE.txt'), 'utf8').trim() : ''

const rule = '='.repeat(78)
const notices = [
  'PEEKO: THIRD-PARTY SOFTWARE NOTICES',
  rule,
  'Peeko includes the third-party software listed below. Each component is',
  'licensed under its own terms, reproduced here. Nothing in the Peeko licence',
  'agreement limits your rights under these licences.',
  '',
  'Electron also ships LICENSE.electron.txt and LICENSES.chromium.html (the',
  'licences for Chromium and its components) in the Peeko installation folder.',
  '',
  'H.264 video is encoded by Microsoft Media Foundation, part of Windows.',
  '',
  rule,
  'FFmpeg',
  rule,
  ffmpegSource,
  '',
  ffmpegLicence,
  '',
  ...packages.flatMap((p) => [
    rule,
    `${p.name} ${p.version}`,
    `Licence: ${p.licence}${p.repo ? `\nSource: ${p.repo.replace(/^git\+/, '')}` : ''}`,
    rule,
    p.text || `(No licence file in the package. Licence declared as ${p.licence}.)`,
    ''
  ])
].join('\n')
fs.writeFileSync(path.join(out, 'THIRD_PARTY_NOTICES.txt'), BOM + notices.replace(/\r?\n/g, '\r\n'))

const table = [
  '# Third-party licences',
  '',
  'Generated by `npm run legal`. The full licence texts ship in the app as',
  '`resources/legal/THIRD_PARTY_NOTICES.txt` (Settings → About → Open-source licences).',
  '',
  '| Component | Version | Licence |',
  '| --- | --- | --- |',
  `| FFmpeg (bundled program) | ${/version (\S+)/.exec(ffmpegSource)?.[1] ?? '?'} | LGPL-3.0-or-later |`,
  ...packages.map((p) => `| ${p.name} | ${p.version} | ${p.licence} |`),
  ''
].join('\n')
fs.writeFileSync(path.join(root, 'docs', 'legal', 'THIRD_PARTY_LICENSES.md'), table)

const licences = [...new Set(packages.map((p) => p.licence))].sort()
console.log(`Legal files written to resources/legal and build/license.txt`)
console.log(`${packages.length} packages + FFmpeg. Licences: ${licences.join(', ')}`)
if (missingText.length) console.log(`No licence file shipped in: ${missingText.map((p) => p.name).join(', ')}`)
const risky = packages.filter((p) => /GPL|AGPL|SSPL|UNKNOWN/i.test(p.licence) && !/LGPL/i.test(p.licence))
if (risky.length) {
  console.error(`Copyleft/unknown licences need review: ${risky.map((p) => `${p.name} (${p.licence})`).join(', ')}`)
  process.exitCode = 1
}
