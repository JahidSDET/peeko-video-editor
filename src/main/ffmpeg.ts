import { app } from 'electron'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import { join } from 'node:path'
import { RESOLUTION_HEIGHT, type Quality, type Resolution } from '../shared/types'

// Peeko ships an LGPL build of FFmpeg (no GPL parts, no libx264) in
// resources/ffmpeg; `npm run fetch-ffmpeg` puts it there. H.264 is encoded by
// Windows' own Media Foundation encoder (h264_mf), which ships with Windows.
export const ffmpegPath = app.isPackaged
  ? join(process.resourcesPath, 'ffmpeg', 'ffmpeg.exe')
  : join(app.getAppPath(), 'resources', 'ffmpeg', 'ffmpeg.exe')

export function ffmpegAvailable(): boolean {
  return fs.existsSync(ffmpegPath)
}

/** Bits per pixel per frame; scaled by output size and frame rate. */
const QUALITY_BPP: Record<Quality, number> = { low: 0.06, medium: 0.09, high: 0.14 }

/** Hardware encoder first (fast, low CPU), then Windows' software encoder. */
const ENCODER_ATTEMPTS: { label: string; args: string[] }[] = [
  { label: 'hardware', args: ['-hw_encoding', '1'] },
  { label: 'software', args: ['-hw_encoding', '0'] }
]

export interface TranscodeOptions {
  resolution: Resolution
  fps: number
  quality: Quality
  hasAudio: boolean
  durationMs: number
}

function run(args: string[], onStderr?: (text: string) => void): Promise<{ code: number; stderr: string }> {
  return new Promise((resolve, reject) => {
    if (!ffmpegAvailable()) {
      reject(new Error('FFmpeg is missing. Run "npm run fetch-ffmpeg" (development) or reinstall Peeko.'))
      return
    }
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
  const bitrate = Math.round(Math.max(1.5e6, Math.min(40e6, w * h * opts.fps * QUALITY_BPP[opts.quality])))
  // Fit inside the target box (upscaling when the screen is smaller), and keep even dimensions for H.264.
  const vf = [
    `scale=w=${w}:h=${h}:force_original_aspect_ratio=decrease:flags=lanczos`,
    'scale=trunc(iw/2)*2:trunc(ih/2)*2',
    `fps=${opts.fps}`
  ].join(',')

  const total = Math.max(1, opts.durationMs)
  let lastError = ''
  for (const encoder of ENCODER_ATTEMPTS) {
    const args = [
      '-hide_banner', '-y',
      '-fflags', '+genpts',
      '-i', input,
      '-map', '0:v:0',
      ...(opts.hasAudio ? ['-map', '0:a:0?'] : []),
      '-vf', vf,
      '-pix_fmt', 'nv12',
      '-c:v', 'h264_mf', ...encoder.args,
      '-rate_control', 'u_vbr', '-b:v', String(bitrate),
      '-profile:v', '100', // H.264 High profile
      '-g', String(opts.fps * 2),
      ...(opts.hasAudio
        ? ['-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-af', 'aresample=async=1:first_pts=0']
        : ['-an']),
      '-movflags', '+faststart',
      output
    ]
    onProgress(0)
    const { code, stderr } = await run(args, (chunk) => {
      const m = /time=(\S+)/.exec(chunk)
      const t = m ? parseTime(m[1]) : null
      if (t !== null) onProgress(Math.min(0.99, t / total))
    })
    if (code === 0) {
      onProgress(1)
      return
    }
    lastError = `${encoder.label} encoder: ${stderr.trim().split(/\r?\n/).slice(-2).join(' ')}`
    fs.rmSync(output, { force: true })
  }
  throw new Error(`Windows could not encode H.264 (${lastError}). On Windows "N" editions, install the Media Feature Pack.`)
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
