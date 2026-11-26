// Builds the website and pushes it to the public GitHub Pages repository.
// Run with: npm run publish-site            (add --cname once DNS for the custom domain is set up)
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const REPO = 'https://github.com/JahidSDET/peeko-website.git'
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..')
const dist = path.join(root, 'website', 'dist')
const work = path.join(root, 'website', '.publish') // git-ignored clone of the Pages repo
const git = (...args) => execFileSync('git', args, { cwd: work, stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim()

execFileSync(process.execPath, [path.join(root, 'scripts', 'build-site.mjs'), ...process.argv.slice(2)], { stdio: 'inherit' })

if (!fs.existsSync(path.join(work, '.git'))) {
  execFileSync('git', ['clone', REPO, work], { stdio: 'inherit' })
}
try {
  git('pull', '--ff-only')
} catch {
  // First publish: the repository is still empty, so there is nothing to pull.
}
for (const entry of fs.readdirSync(work)) {
  if (entry !== '.git') fs.rmSync(path.join(work, entry), { recursive: true, force: true })
}
fs.cpSync(dist, work, { recursive: true })
git('add', '-A')
if (!git('status', '--porcelain')) {
  console.log('Website unchanged; nothing to publish.')
  process.exit(0)
}
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version
git('commit', '-m', `Publish website (Peeko ${version})`)
git('push', 'origin', 'HEAD:main')
console.log('Published. GitHub Pages updates within a minute or two.')
