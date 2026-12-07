import type { Theme } from '../features/theme/useTheme'
import { MoonIcon, SunIcon } from './Icons'

interface ThemeToggleProps {
  theme: Theme
  onToggle: () => void
}

export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const label = theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'
  return (
    <button type="button" className="icon-button theme-toggle" onClick={onToggle} aria-label={label} title={label}>
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}
