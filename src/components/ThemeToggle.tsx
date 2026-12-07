import { Moon, Sun } from '@phosphor-icons/react'
import type { Theme } from '../features/theme/useTheme'

interface ThemeToggleProps {
  theme: Theme
  onToggle: () => void
}

export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const label = theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'
  return (
    <button type="button" className="icon-button theme-toggle" onClick={onToggle} aria-label={label} title={label}>
      {theme === 'dark' ? (
        <Sun weight="bold" size={20} aria-hidden="true" />
      ) : (
        <Moon weight="bold" size={20} aria-hidden="true" />
      )}
    </button>
  )
}
