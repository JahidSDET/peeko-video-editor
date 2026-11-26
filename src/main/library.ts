import { app, protocol, shell } from 'electron'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { basename, dirname, extname, join, resolve, sep } from 'node:path'
import { Readable } from 'node:stream'
import type { RecordingItem, Result } from '../shared/types'
import { makeThumbnail, probe } from './ffmpeg'
import { getSettings } from './settings'

export const MEDIA_SCHEME = 'media'

const thumbsDir = (): string => join(app.getPath('userData'), 'thumbnails')

export function mediaUrl(file: string): string {
  return `${MEDIA_SCHEME}://file/${encodeURIComponent(file)}`
}

interface CacheEntry {
  mtimeMs: number
  sizeBytes: number
  durationMs: number
  width: number
  height: number
  thumb: string | null
}
const cache = new Map<string, CacheEntry>()

function thumbPathFor(file: string, mtimeMs: number): string {
  const hash = createHash('sha1').update(`${file}|${mtimeMs}`).digest('hex').slice(0, 16)
  return join(thumbsDir(), `${hash}.jpg`)
}

async function describe(file: string): Promise<RecordingItem> {
  const stat = await fs.promises.stat(file)
  let entry = cache.get(file)
  if (!entry || entry.mtimeMs !== stat.mtimeMs || entry.sizeBytes !== stat.size) {
    const info = await probe(file).catch(() => ({ durationMs: 0, width: 0, height: 0 }))
    const thumb = thumbPathFor(file, stat.mtimeMs)
    let hasThumb = fs.existsSync(thumb)
    if (!hasThumb) {
      await fs.promises.mkdir(thumbsDir(), { recursive: true })
      hasThumb = await makeThumbnail(file, thumb, info.durationMs).catch(() => false)
    }
    entry = { mtimeMs: stat.mtimeMs, sizeBytes: stat.size, ...info, thumb: hasThumb ? thumb : null }
    cache.set(file, entry)
  }
  return {
    path: file,
    fileName: basename(file),
    name: basename(file, extname(file)),
    sizeBytes: entry.sizeBytes,
    createdAt: stat.birthtimeMs || stat.mtimeMs,
    durationMs: entry.durationMs,
    width: entry.width,
    height: entry.height,
    url: `${mediaUrl(file)}?v=${Math.round(entry.mtimeMs)}`,
    thumbUrl: entry.thumb ? mediaUrl(entry.thumb) : null
  }
}

export async function describeRecording(file: string): Promise<RecordingItem> {
  return describe(file)
}

export async function listRecordings(): Promise<RecordingItem[]> {
  const dir = getSettings().saveDir
  await fs.promises.mkdir(dir, { recursive: true })
  const names = await fs.promises.readdir(dir)
  const items: RecordingItem[] = []
  for (const name of names) {
    if (extname(name).toLowerCase() !== '.mp4') continue
    try {
      items.push(await describe(join(dir, name)))
    } catch {
      // File vanished or is unreadable; skip it.
    }
  }
  return items.sort((a, b) => b.createdAt - a.createdAt)
}

function isInside(file: string, dir: string): boolean {
  const f = resolve(file).toLowerCase()
  const d = resolve(dir).toLowerCase()
  return f.startsWith(d.endsWith(sep) ? d : d + sep)
}

/** Only files in the current save folder may be renamed, deleted or opened. */
function assertManaged(file: string): void {
  if (!isInside(file, getSettings().saveDir)) throw new Error('That file is not in your recordings folder.')
}

const INVALID_CHARS = /[<>:"/\\|?*\u0000-\u001f]/g

/** Make a user-typed name safe to use as a Windows file name. */
export function sanitizeFileName(name: string): string {
  return name.replace(INVALID_CHARS, '').trim().replace(/[. ]+$/, '').slice(0, 150)
}

export async function renameRecording(file: string, newName: string): Promise<Result<RecordingItem>> {
  try {
    assertManaged(file)
    const clean = sanitizeFileName(newName)
    if (!clean) return { ok: false, error: 'Please enter a valid name.' }
    const target = join(dirname(file), `${clean}.mp4`)
    if (target.toLowerCase() !== file.toLowerCase() && fs.existsSync(target)) {
      return { ok: false, error: 'A recording with that name already exists.' }
    }
    await fs.promises.rename(file, target)
    cache.delete(file)
    return { ok: true, value: await describe(target) }
  } catch (err) {
    return { ok: false, error: friendlyFsError(err) }
  }
}

export async function deleteRecording(file: string): Promise<Result> {
  try {
    assertManaged(file)
    // Recycle Bin rather than a permanent delete, so a mistake can be undone.
    await shell.trashItem(file)
    const entry = cache.get(file)
    if (entry?.thumb) fs.promises.rm(entry.thumb, { force: true }).catch(() => undefined)
    cache.delete(file)
    return { ok: true, value: undefined }
  } catch (err) {
    return { ok: false, error: friendlyFsError(err) }
  }
}

export function showInFolder(file: string): void {
  assertManaged(file)
  shell.showItemInFolder(file)
}

export async function openFile(file: string): Promise<void> {
  assertManaged(file)
  await shell.openPath(file)
}

function friendlyFsError(err: unknown): string {
  const code = (err as NodeJS.ErrnoException)?.code
  if (code === 'EBUSY' || code === 'EPERM') return 'The file is in use by another program. Close it and try again.'
  if (code === 'ENOENT') return 'The file no longer exists.'
  return err instanceof Error ? err.message : String(err)
}

/** Must run before app.whenReady(). */
export function registerMediaScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: MEDIA_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
  ])
}

/**
 * Serves recordings and thumbnails to the renderer with HTTP range support,
 * so the <video> element can seek. Restricted to the save and thumbnail folders.
 */
export function handleMediaProtocol(): void {
  protocol.handle(MEDIA_SCHEME, async (request) => {
    try {
      const url = new URL(request.url)
      const file = decodeURIComponent(url.pathname.replace(/^\//, ''))
      if (!isInside(file, getSettings().saveDir) && !isInside(file, thumbsDir())) {
        return new Response('Forbidden', { status: 403 })
      }
      const stat = await fs.promises.stat(file)
      const type = extname(file).toLowerCase() === '.jpg' ? 'image/jpeg' : 'video/mp4'
      const range = request.headers.get('range')
      let start = 0
      let end = stat.size - 1
      let status = 200
      if (range) {
        const m = /bytes=(\d*)-(\d*)/.exec(range)
        if (m) {
          if (m[1] === '' && m[2] !== '') {
            start = Math.max(0, stat.size - Number(m[2]))
          } else {
            start = Number(m[1] || 0)
            if (m[2] !== '') end = Math.min(end, Number(m[2]))
          }
          if (start > end || start >= stat.size) {
            return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${stat.size}` } })
          }
          status = 206
        }
      }
      const stream = fs.createReadStream(file, { start, end })
      const headers: Record<string, string> = {
        'Content-Type': type,
        'Content-Length': String(end - start + 1),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store'
      }
      if (status === 206) headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`
      return new Response(Readable.toWeb(stream) as unknown as ReadableStream, { status, headers })
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })
}
