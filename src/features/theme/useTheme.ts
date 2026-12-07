import { useCallback, useEffect, useState } from 'react'
import { getLocalStorage } from '../../lib/browserStorage'
import { createLogger, serializeError } from '../../lib/logger'

const log = createLogger('theme')

export type Theme = 'light' | 'dark'
/** Тот же ключ читает скрипт в index.html, чтобы тема применилась до первой отрисовки. */
export const THEME_STORAGE_KEY = 'todo-list/theme'
const DARK_QUERY = '(prefers-color-scheme: dark)'

function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark'
}

function systemTheme(): Theme {
  if (typeof window.matchMedia !== 'function') return 'light'
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light'
}

function readStoredTheme(): Theme | null {
  const { storage } = getLocalStorage()
  try {
    const value = storage?.getItem(THEME_STORAGE_KEY)
    return isTheme(value) ? value : null
  } catch (error) {
    log.warn('failed to read saved theme, falling back to system theme', { error: serializeError(error) })
    return null
  }
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
}

export function useTheme() {
  const [state, setState] = useState(() => {
    const stored = readStoredTheme()
    const theme = stored ?? systemTheme()
    log.debug('theme resolved', { theme, source: stored ? 'saved' : 'system' })
    return { theme, explicit: stored !== null }
  })

  useEffect(() => {
    applyTheme(state.theme)
  }, [state.theme])

  // Пока пользователь сам не выбрал тему, следуем за системной.
  useEffect(() => {
    if (state.explicit || typeof window.matchMedia !== 'function') return
    const media = window.matchMedia(DARK_QUERY)
    const onChange = (event: MediaQueryListEvent) => {
      const theme: Theme = event.matches ? 'dark' : 'light'
      log.info('system theme changed', { theme })
      setState({ theme, explicit: false })
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [state.explicit])

  const toggleTheme = useCallback(() => {
    const theme: Theme = state.theme === 'dark' ? 'light' : 'dark'
    setState({ theme, explicit: true })
    log.info('theme toggled', { from: state.theme, to: theme })
    saveTheme(theme)
  }, [state.theme])

  return { theme: state.theme, toggleTheme }
}

function saveTheme(theme: Theme) {
  const { storage, error } = getLocalStorage()
  if (!storage) {
    log.warn('theme not saved: localStorage unavailable', { theme, error: serializeError(error) })
    return
  }
  try {
    storage.setItem(THEME_STORAGE_KEY, theme)
    log.debug('theme saved', { theme })
  } catch (saveError) {
    log.error('failed to save theme', { theme, error: serializeError(saveError) })
  }
}
