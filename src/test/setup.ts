import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { setLogLevel } from '../lib/logger'

// Логи в тестах не нужны: поведение логгера проверяется отдельно в logger.test.ts.
setLogLevel('silent')

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  delete document.documentElement.dataset.theme
})
