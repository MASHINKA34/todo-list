import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { setLogLevel } from '../lib/logger'

// Логи в тестах не нужны: поведение логгера проверяется отдельно в logger.test.ts.
setLogLevel('silent')

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.localStorage.clear()
  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.spotlight
  document.documentElement.removeAttribute('style')
})
