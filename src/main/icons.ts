import { app, nativeImage, type NativeImage } from 'electron'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'

// Peeko logo PNGs are generated from build/icon.svg by `npm run icons`.
const resourcesDir = (): string =>
  app.isPackaged ? join(process.resourcesPath, 'icons') : join(app.getAppPath(), 'resources')

// Tiny PNG encoder for the recording/paused tray dots.

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(buf: Buffer): number {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

type RGB = [number, number, number]

/** Draw a dot, optionally inside a ring, with anti-aliased edges. */
function drawIcon(size: number, dot: RGB, ring: RGB | null): Buffer {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  const c = (size - 1) / 2
  const outer = size / 2 - 0.5
  const ringInner = outer - Math.max(1.5, size / 10)
  const dotR = ring ? ringInner - Math.max(1.5, size / 9) : outer
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - c, y - c)
      const cov = (r: number): number => Math.min(1, Math.max(0, r - d + 0.5))
      let color: RGB = dot
      let a = cov(dotR)
      if (ring) {
        const ringA = cov(outer) * (1 - cov(ringInner))
        if (ringA > a) {
          color = ring
          a = ringA
        }
      }
      const i = y * (size * 4 + 1) + 1 + x * 4
      raw[i] = color[0]
      raw[i + 1] = color[1]
      raw[i + 2] = color[2]
      raw[i + 3] = Math.round(a * 255)
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr.writeUInt8(8, 8) // bit depth
  ihdr.writeUInt8(6, 9) // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ])
}

function image(dot: RGB, ring: RGB | null): NativeImage {
  const img = nativeImage.createFromBuffer(drawIcon(16, dot, ring))
  img.addRepresentation({ scaleFactor: 2, buffer: drawIcon(32, dot, ring) })
  return img
}

export const icons = {
  // tray.png is picked with tray@2x.png automatically on high-DPI screens.
  idle: (): NativeImage => nativeImage.createFromPath(join(resourcesDir(), 'tray.png')),
  recording: (): NativeImage => image([255, 77, 94], null),
  paused: (): NativeImage => image([255, 184, 77], null),
  app: (): NativeImage => nativeImage.createFromPath(join(resourcesDir(), 'icon.png'))
}
