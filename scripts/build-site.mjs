// Builds the Peeko website (static, for GitHub Pages) into website/dist.
//   - website/src/*.html: pages with <!--HEAD-->, <!--HEADER-->, <!--FOOTER-->,
//     <!--ILL:name--> (inline SVG illustration) and <!--ICON:check--> markers
//   - docs/legal/*.md: rendered to privacy.html and licenses.html,
//     so the website always matches the documents shipped in the app.
// Run with: npm run site        (writes CNAME for the custom domain; add --no-cname to skip)
import fs from 'node:fs'
import path from 'node:path'
import { marked } from 'marked'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..')
const src = path.join(root, 'website', 'src')
const dist = path.join(root, 'website', 'dist')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const SITE = (pkg.homepage || 'https://peeko.flowgenius.tech').replace(/\/$/, '')
const DOMAIN = new URL(SITE).host

const CHECK =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>'

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

function head({ title, description, path: p }) {
  return `<meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${SITE}/${p}" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${SITE}/${p}" />
    <meta property="og:image" content="${SITE}/assets/peeko-tour-poster.jpg" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="theme-color" content="#f67aa9" />
    <link rel="icon" type="image/svg+xml" href="assets/logo.svg" />
    <link rel="icon" type="image/png" href="assets/favicon.png" />
    <link rel="stylesheet" href="assets/site.css" />
    <script>
      ;(function () {
        var t = localStorage.getItem('peeko-theme')
        if (!t) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
        document.documentElement.dataset.theme = t
      })()
    </script>
    <script src="assets/site.js" defer></script>`
}

const HEADER = `<a class="skip" href="#main">Skip to content</a>
    <header class="site-header">
      <nav class="wrap nav" aria-label="Main">
        <a class="brand" href="index.html"><img src="assets/logo.svg" alt="" width="34" height="34" />Peeko</a>
        <div class="nav-links">
          <a href="index.html#features">Features</a>
          <a href="index.html#tour">Tour</a>
          <a href="index.html#free">Free</a>
          <a href="index.html#faq">FAQ</a>
          <a href="contact.html">Contact</a>
        </div>
        <button class="icon-btn" type="button" data-theme-toggle aria-label="Switch theme"></button>
        <a class="btn btn-primary btn-sm" href="https://github.com/JahidSDET/peeko-video-editor/releases/latest" rel="noopener">Download</a>
        <button class="icon-btn menu-btn" type="button" data-menu aria-label="Menu" aria-expanded="false">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
        </button>
      </nav>
    </header>`

const FOOTER = `<footer class="site-footer">
      <div class="wrap footer-row">
        <div>© <span data-year>2026</span> Jahidul Islam · Peeko v${pkg.version}</div>
        <nav class="footer-links" aria-label="Legal">
          <a href="privacy.html">Privacy Policy</a>
          <a href="licenses.html">Open-source licences</a>
          <a href="contact.html">Contact</a>
        </nav>
      </div>
      <div class="wrap footer-badge">
        <a href="https://programmerneeds.com/tools/peeko-free-screen-recorder-for-windows?utm_source=maker-site&amp;utm_medium=badge&amp;utm_campaign=peeko-free-screen-recorder-for-windows" target="_blank" rel="nofollow noopener"><img src="https://programmerneeds.com/api/badge/peeko-free-screen-recorder-for-windows?v=10" alt="Find Peeko – Free Screen Recorder for Windows on ProgrammerNeeds" width="220" height="54" loading="lazy" /></a>
      </div>
    </footer>`

function render(html) {
  return html
    .replace(/<!--HEAD (.*?)-->/, (_, attrs) => {
      const a = Object.fromEntries([...attrs.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]))
      return head(a)
    })
    .replace('<!--HEADER-->', HEADER)
    .replace('<!--FOOTER-->', FOOTER)
    .replace(/<!--ICON:check-->/g, CHECK)
    .replace(/<!--ILL:(\w+)-->/g, (_, name) => fs.readFileSync(path.join(src, 'assets', 'ill', `${name}.svg`), 'utf8'))
}

fs.rmSync(dist, { recursive: true, force: true })
fs.mkdirSync(dist, { recursive: true })
fs.cpSync(path.join(src, 'assets'), path.join(dist, 'assets'), {
  recursive: true,
  filter: (p) => !p.includes(`${path.sep}ill`)
})

for (const f of fs.readdirSync(src).filter((f) => f.endsWith('.html'))) {
  fs.writeFileSync(path.join(dist, f), render(fs.readFileSync(path.join(src, f), 'utf8')))
}

// Legal pages from the same Markdown the app ships
const LEGAL = [
  ['PRIVACY_POLICY.md', 'privacy.html', 'Privacy Policy', 'How Peeko handles your information: everything stays on your computer.'],
  ['THIRD_PARTY_LICENSES.md', 'licenses.html', 'Open-source licences', 'Open-source software included in Peeko, including FFmpeg (LGPL).']
]
marked.setOptions({ gfm: true })
for (const [md, out, title, description] of LEGAL) {
  let body = marked.parse(fs.readFileSync(path.join(root, 'docs', 'legal', md), 'utf8'))
  if (out === 'licenses.html') {
    body = body.replace(
      /<p>Generated by[\s\S]*?<\/p>/,
      '<p>Peeko includes the open-source components below. Full licence texts are included with the app (Settings → About → Open-source licences). FFmpeg is licensed under the LGPL v3; its source code is available at <a href="https://ffmpeg.org/download.html">ffmpeg.org</a>.</p>'
    )
  }
  const page = `<!doctype html>
<html lang="en">
  <head>
    <!--HEAD title="${title}: Peeko" description="${description}" path="${out}"-->
  </head>
  <body>
    <!--HEADER-->
    <main id="main" class="wrap">
      <article class="card doc">
${body}
      </article>
    </main>
    <!--FOOTER-->
  </body>
</html>
`
  fs.writeFileSync(path.join(dist, out), render(page))
}

// 404, robots, sitemap, and no Jekyll processing on GitHub Pages
fs.writeFileSync(
  path.join(dist, '404.html'),
  render(`<!doctype html>
<html lang="en">
  <head>
    <!--HEAD title="Page not found: Peeko" description="This page doesn't exist." path="404.html"-->
  </head>
  <body>
    <!--HEADER-->
    <main id="main" class="wrap">
      <article class="card doc" style="text-align:center">
        <h1>Page not found</h1>
        <p class="muted">The page you're looking for doesn't exist.</p>
        <p><a class="btn btn-primary" href="index.html">Back to Peeko</a></p>
      </article>
    </main>
    <!--FOOTER-->
  </body>
</html>
`)
)
fs.writeFileSync(path.join(dist, '.nojekyll'), '')
fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`)
const pages = ['', 'contact.html', 'privacy.html', 'licenses.html']
fs.writeFileSync(
  path.join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `  <url><loc>${SITE}/${p}</loc></url>`).join('\n')}\n</urlset>\n`
)
// GitHub Pages reads the custom domain from this file; publishing without it would disconnect the domain.
const withCname = !process.argv.includes('--no-cname')
if (withCname) fs.writeFileSync(path.join(dist, 'CNAME'), `${DOMAIN}\n`)

const left = fs.readdirSync(dist).filter((f) => f.endsWith('.html')).filter((f) => /<!--(HEAD|HEADER|FOOTER|ILL|ICON)/.test(fs.readFileSync(path.join(dist, f), 'utf8')))
if (left.length) throw new Error(`Unrendered markers in ${left.join(', ')}`)
console.log(`Website built in website/dist (${fs.readdirSync(dist).length} entries) for ${SITE}${withCname ? ` (custom domain ${DOMAIN})` : ''}`)
