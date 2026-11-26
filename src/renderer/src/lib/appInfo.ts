import { useEffect, useState } from 'react'
import type { AppInfo } from '../../../shared/types'

// Fetched once over the preload bridge, then shared by every component.
let cached: Promise<AppInfo> | null = null

export function useAppInfo(): AppInfo | null {
  const [info, setInfo] = useState<AppInfo | null>(null)
  useEffect(() => {
    let alive = true
    cached ??= window.api.getAppInfo()
    cached.then((i) => alive && setInfo(i)).catch(() => (cached = null))
    return () => {
      alive = false
    }
  }, [])
  return info
}
