import { useEffect, useState } from 'react'
import type { ResolvedTheme, ThemeSetting } from '../../../shared/types'

// The main process owns the resolved theme (it knows the Windows setting);
// every window mirrors it onto <html data-theme="…"> for the CSS tokens.
let current: ResolvedTheme = 'dark'
const listeners = new Set<(t: ResolvedTheme) => void>()

function apply(t: ResolvedTheme): void {
  current = t
  document.documentElement.dataset.theme = t
  for (const fn of listeners) fn(t)
}

export async function initTheme(): Promise<void> {
  window.api.onTheme(apply)
  try {
    apply(await window.api.getTheme())
  } catch {
    apply('dark')
  }
}

export async function setThemeSetting(theme: ThemeSetting): Promise<void> {
  apply(await window.api.setTheme(theme))
}

export function useResolvedTheme(): ResolvedTheme {
  const [t, setT] = useState(current)
  useEffect(() => {
    listeners.add(setT)
    setT(current)
    return () => {
      listeners.delete(setT)
    }
  }, [])
  return t
}
