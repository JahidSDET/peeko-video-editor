import { Moon, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ThemeSetting } from '../../../shared/types'
import { useResolvedTheme } from '../lib/theme'

/** Title-bar sun/moon button: flips between light and dark. */
export default function ThemeToggle({ onChange }: { onChange: (t: ThemeSetting) => void }): ReactNode {
  const theme = useResolvedTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={() => onChange(next)}
      title={`Switch to ${next} mode`}
      aria-label={`Switch to ${next} mode`}
    >
      {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  )
}
