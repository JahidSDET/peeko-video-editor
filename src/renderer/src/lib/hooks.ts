import { useEffect, useState } from 'react'
import type { RecState } from '../../../shared/types'
import { micConstraints, readLevel, recorder, webcamConstraints } from './recorder'

export function useRecState(): RecState {
  const [state, setState] = useState<RecState>(recorder.getState())
  useEffect(() => recorder.subscribe(setState), [])
  return state
}

export function useAudioInputs(): { devices: MediaDeviceInfo[]; refresh: () => void } {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const refresh = (): void => {
    navigator.mediaDevices
      .enumerateDevices()
      .then((all) => setDevices(all.filter((d) => d.kind === 'audioinput' && d.deviceId !== 'communications')))
      .catch(() => setDevices([]))
  }
  useEffect(() => {
    refresh()
    navigator.mediaDevices.addEventListener('devicechange', refresh)
    return () => navigator.mediaDevices.removeEventListener('devicechange', refresh)
  }, [])
  return { devices, refresh }
}

/**
 * Live microphone level for the setup screen (before recording starts).
 * Volume is applied so the meter shows what will actually be recorded.
 */
export function useMicPreview(
  enabled: boolean,
  deviceId: string,
  volume: number,
  onOpened?: () => void
): { level: number; error: string | null } {
  const [level, setLevel] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [gainNode, setGainNode] = useState<GainNode | null>(null)

  useEffect(() => {
    if (!enabled) {
      setLevel(0)
      setError(null)
      return
    }
    let cancelled = false
    let raf = 0
    let stream: MediaStream | null = null
    let ctx: AudioContext | null = null
    navigator.mediaDevices
      .getUserMedia({ audio: micConstraints(deviceId) })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop())
          return
        }
        stream = s
        setError(null)
        onOpened?.()
        ctx = new AudioContext()
        const src = ctx.createMediaStreamSource(s)
        const gain = ctx.createGain()
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 1024
        src.connect(gain)
        gain.connect(analyser)
        setGainNode(gain)
        const buf = new Float32Array(analyser.fftSize)
        let last = 0
        const loop = (t: number): void => {
          if (t - last > 50) {
            setLevel(readLevel(analyser, buf))
            last = t
          }
          raf = requestAnimationFrame(loop)
        }
        raf = requestAnimationFrame(loop)
      })
      .catch((err: DOMException) => {
        if (!cancelled) setError(err.name === 'NotAllowedError' ? 'Microphone permission denied' : 'Microphone unavailable')
      })
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      stream?.getTracks().forEach((t) => t.stop())
      void ctx?.close()
      setGainNode(null)
      setLevel(0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, deviceId])

  useEffect(() => {
    if (gainNode) gainNode.gain.value = volume / 100
  }, [gainNode, volume])

  return { level, error }
}

export function useVideoInputs(): { devices: MediaDeviceInfo[]; refresh: () => void } {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const refresh = (): void => {
    navigator.mediaDevices
      .enumerateDevices()
      .then((all) => setDevices(all.filter((d) => d.kind === 'videoinput')))
      .catch(() => setDevices([]))
  }
  useEffect(() => {
    refresh()
    navigator.mediaDevices.addEventListener('devicechange', refresh)
    return () => navigator.mediaDevices.removeEventListener('devicechange', refresh)
  }, [])
  return { devices, refresh }
}

/** Live webcam stream for the setup screen; released when disabled. */
export function useWebcamStream(
  enabled: boolean,
  deviceId: string,
  onOpened?: () => void
): { stream: MediaStream | null; error: string | null } {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!enabled) {
      setStream(null)
      setError(null)
      return
    }
    let cancelled = false
    let opened: MediaStream | null = null
    navigator.mediaDevices
      .getUserMedia({ video: webcamConstraints(deviceId, 30), audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop())
        opened = s
        setStream(s)
        setError(null)
        onOpened?.()
        s.getVideoTracks()[0]?.addEventListener('ended', () => {
          setStream(null)
          setError('Webcam disconnected.')
        })
      })
      .catch((err: DOMException) => {
        if (cancelled) return
        setStream(null)
        setError(
          err.name === 'NotAllowedError'
            ? 'Camera permission was denied.'
            : err.name === 'NotReadableError'
              ? 'The webcam is in use by another app.'
              : err.name === 'OverconstrainedError'
                ? 'The selected webcam is not available.'
                : 'No webcam detected.'
        )
      })
    return () => {
      cancelled = true
      opened?.getTracks().forEach((t) => t.stop())
      setStream(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, deviceId])
  return { stream, error }
}
