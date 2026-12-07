import { StrictMode } from 'react'
import { createRoot, type ErrorInfo } from 'react-dom/client'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { getLocalStorage } from './lib/browserStorage.ts'
import { createLogger, resolveLogLevel, serializeError, setLogLevel } from './lib/logger.ts'
import '@fontsource-variable/jetbrains-mono'
import './index.css'

const log = createLogger('app')

const { storage } = getLocalStorage()
const logLevel = resolveLogLevel(window.location.search, storage)
setLogLevel(logLevel.level)

log.info('starting todo-list', {
  version: __APP_VERSION__,
  commit: __APP_COMMIT__,
  mode: import.meta.env.MODE,
  base: import.meta.env.BASE_URL,
  url: window.location.origin + window.location.pathname,
  logLevel: logLevel.level,
  logLevelSource: logLevel.source,
  localStorage: storage ? 'available' : 'unavailable',
  language: navigator.language,
})
if (logLevel.storageError) {
  log.warn('could not remember log level in localStorage', { error: serializeError(logLevel.storageError) })
}

window.addEventListener('error', (event) => {
  log.error('uncaught error', {
    message: event.message,
    source: event.filename,
    line: event.lineno,
    column: event.colno,
    error: serializeError(event.error),
  })
})

window.addEventListener('unhandledrejection', (event) => {
  log.error('unhandled promise rejection', { reason: serializeError(event.reason) })
})

const reactErrorContext = (error: unknown, info: ErrorInfo) => ({
  error: serializeError(error),
  componentStack: info.componentStack,
})

const rootElement = document.getElementById('root')
if (!rootElement) {
  log.error('mount failed: element #root not found in index.html')
  throw new Error('Element #root not found')
}

log.debug('mounting React root')
createRoot(rootElement, {
  onUncaughtError: (error, info) => log.error('React uncaught error', reactErrorContext(error, info)),
  onCaughtError: (error, info) => log.error('React error caught by ErrorBoundary', reactErrorContext(error, info)),
  onRecoverableError: (error, info) => log.warn('React recovered from error', reactErrorContext(error, info)),
}).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
log.info('app mounted', { sincePageStartMs: Math.round(performance.now()) })
