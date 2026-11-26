// Renders build/icon.svg into every icon the app needs, using Electron's own Chromium.
// Run with: npm run icons
const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..')
const svgPath = path.join(root, 'build', 'icon.svg')
const ICO_SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256]

/** ICO container holding PNG-compressed images (supported since Windows Vista). */
function buildIco(pngs) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2) // type: icon
  header.writeUInt16LE(pngs.length, 4)
  const dir = Buffer.alloc(16 * pngs.length)
  let offset = 6 + dir.length
  pngs.forEach(({ size, data }, i) => {
    const o = i * 16
    dir.writeUInt8(size >= 256 ? 0 : size, o)
    dir.writeUInt8(size >= 256 ? 0 : size, o + 1)
    dir.writeUInt8(0, o + 2) // palette
    dir.writeUInt8(0, o + 3)
    dir.writeUInt16LE(1, o + 4) // planes
    dir.writeUInt16LE(32, o + 6) // bpp
    dir.writeUInt32LE(data.length, o + 8)
    dir.writeUInt32LE(offset, o + 12)
    offset += data.length
  })
  return Buffer.concat([header, dir, ...pngs.map((p) => p.data)])
}

app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  const svg = fs.readFileSync(svgPath, 'utf8')
  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } })
  await win.loadURL('data:text/html,<html><body></body></html>')
  const sizes = [...new Set([...ICO_SIZES, 32, 512])]
  const dataUrls = await win.webContents.executeJavaScript(`(async () => {
    const img = new Image()
    img.src = 'data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}'
    await img.decode()
    const out = {}
    for (const s of ${JSON.stringify(sizes)}) {
      const c = document.createElement('canvas')
      c.width = c.height = s
      const ctx = c.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, s, s)
      out[s] = c.toDataURL('image/png')
    }
    return out
  })()`)
  const png = (s) => Buffer.from(dataUrls[s].split(',')[1], 'base64')

  const write = (rel, data) => {
    const file = path.join(root, rel)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, data)
    console.log('wrote', rel)
  }
  write('build/icon.ico', buildIco(ICO_SIZES.map((size) => ({ size, data: png(size) }))))
  write('build/icon.png', png(512))
  write('resources/icon.png', png(256))
  write('resources/tray.png', png(16))
  write('resources/tray@2x.png', png(32))
  write('src/renderer/src/assets/logo.svg', svg)
  app.quit()
})
