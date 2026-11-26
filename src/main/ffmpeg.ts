import { spawn } from 'node:child_process'
import ffmpegStatic from 'ffmpeg-static'
import { RESOLUTION_HEIGHT, type Quality, type Resolution } from '../shared/types'

// In a packaged app the binary lives outside the asar archive.
export const ffmpegPath = String(ffmpegStatic ?? 'ffmpeg').replace('app.asar', 'app.asar.unpacked')

const QUALITY: Record<Quality, { crf: number; preset: string }> = {
  low: { crf: 28, preset: 'veryfast' },
  medium: { crf: 23, preset: 'veryfast' },
  high: { crf: 18, preset: 'fast' }
}

export interface TranscodeOptions {
  resolution: Resolution
  fps: number
  quality: Quality
  hasAudio: boolean
  durationMs: number
}

function run(args: string[], onStderr?: (text: string) => void): Promise<{ code: number; stderr: string }> {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath, args, { windowsHide: true })
    let stderr = ''
    proc.stderr.setEncoding('utf8')
    proc.stderr.on('data', (chunk: string) => {
      stderr = (stderr + chunk).slice(-20_000)
      onStderr?.(chunk)
    })
    proc.on('error', reject)
    proc.on('close', (code) => resolve({ code: code ?? -1, stderr }))
  })
}

function parseTime(text: string): number | null {
  const m = /(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/.exec(text)
  if (!m) return null
  return (Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])) * 1000
}

/**
 * Convert the raw WebM capture into an MP4 (H.264 + AAC) at the requested
 * resolution, constant frame rate and quality. Audio is resampled against its
 * timestamps so it stays in sync with the video over long recordings.
 */
export async function transcodeToMp4(
  input: string,
  output: string,
  opts: TranscodeOptions,
  onProgress: (fraction: number) => void
): Promise<void> {
  const h = RESOLUTION_HEIGHT[opts.resolution]
  const w = Math.round((h * 16) / 9)
  const q = QUALITY[opts.quality]
  // Fit inside the target box, never upscale, and keep even dimensions for H.264.
  const vf = [
    `scale=w='min(${w},iw)':h='min(${h},ih)':force_original_aspect_ratio=decrease:flags=lanczos`,
    'scale=trunc(iw/2)*2:trunc(ih/2)*2',
    `fps=${opts.fps}`
  ].join(',')

  const args = [
    '-hide_banner', '-y',
    '-fflags', '+genpts',
    '-i', input,
    '-map', '0:v:0',
    ...(opts.hasAudio ? ['-map', '0:a:0?'] : []),
    '-vf', vf,
    '-c:v', 'libx264', '-preset', q.preset, '-crf', String(q.crf),
    '-pix_fmt', 'yuv420p',
    ...(opts.hasAudio
      ? ['-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-af', 'aresample=async=1:first_pts=0']
      : ['-an']),
    '-movflags', '+faststart',
    output
  ]

  const total = Math.max(1, opts.durationMs)
  const { code, stderr } = await run(args, (chunk) => {
    const m = /time=(\S+)/.exec(chunk)
    const t = m ? parseTime(m[1]) : null
    if (t !== null) onProgress(Math.min(0.99, t / total))
  })
  if (code !== 0) {
    const lastLines = stderr.trim().split(/\r?\n/).slice(-3).join(' ')
    throw new Error(`FFmpeg exited with code ${code}: ${lastLines}`)
  }
  onProgress(1)
}

export interface ProbeResult {
  durationMs: number
  width: number
  height: number
}

/** Read duration and resolution from FFmpeg's input banner (no ffprobe needed). */
export async function probe(file: string): Promise<ProbeResult> {
  const { stderr } = await run(['-hide_banner', '-i', file])
  const dur = /Duration:\s*(\d+:\d{2}:\d{2}(?:\.\d+)?)/.exec(stderr)
  const size = /Video:.*?,\s*(\d{2,5})x(\d{2,5})/.exec(stderr)
  return {
    durationMs: dur ? (parseTime(dur[1]) ?? 0) : 0,
    width: size ? Number(size[1]) : 0,
    height: size ? Number(size[2]) : 0
  }
}

export async function makeThumbnail(file: string, out: string, durationMs: number): Promise<boolean> {
  const at = Math.min(1, durationMs / 2000).toFixed(2)
  const { code } = await run([
    '-hide_banner', '-y', '-ss', at, '-i', file,
    '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '4', out
  ])
  return code === 0
}
