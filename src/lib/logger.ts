/**
 * Небольшой логгер для браузера: время с миллисекундами, уровень, модуль, сообщение и контекст в JSON.
 *
 * Уровень задаётся без правки кода: `?log=debug` в адресе (запоминается в localStorage),
 * `?log=info` возвращает обычный режим. По умолчанию - info.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent'
export type LogContext = Record<string, unknown>

export interface Logger {
  debug(message: string, context?: LogContext): void
  info(message: string, context?: LogContext): void
  warn(message: string, context?: LogContext): void
  error(message: string, context?: LogContext): void
}

export const LOG_LEVEL_STORAGE_KEY = 'todo-list/log-level'
export const DEFAULT_LOG_LEVEL: LogLevel = 'info'

const LEVEL_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
}

/** Длинный контекст обрезается, чтобы одна строка лога не забивала консоль. */
const MAX_CONTEXT_CHARS = 2000
const MAX_CAUSE_DEPTH = 3

let currentLevel: LogLevel = DEFAULT_LOG_LEVEL

export function isLogLevel(value: unknown): value is LogLevel {
  return typeof value === 'string' && Object.hasOwn(LEVEL_WEIGHT, value)
}

export function setLogLevel(level: LogLevel): void {
  currentLevel = level
}

export function getLogLevel(): LogLevel {
  return currentLevel
}

/** Ошибка через JSON.stringify превращается в `{}`, поэтому раскладываем её поля явно. */
export function serializeError(error: unknown, depth = 0): LogContext {
  if (!(error instanceof Error)) {
    return { nonErrorValue: typeof error === 'string' ? error : safeString(error) }
  }
  const result: LogContext = { name: error.name, message: error.message }
  const code = (error as { code?: unknown }).code
  if (code !== undefined) result.code = code
  if (error.stack) result.stack = error.stack
  if (error.cause !== undefined && depth < MAX_CAUSE_DEPTH) {
    result.cause = serializeError(error.cause, depth + 1)
  }
  return result
}

function safeString(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value)
  } catch {
    return String(value)
  }
}

export function stringifyContext(context: LogContext): string {
  let json: string
  try {
    json = JSON.stringify(context, (_key, value: unknown) =>
      value instanceof Error ? serializeError(value) : value,
    )
  } catch (error) {
    json = JSON.stringify({ contextSerializationFailed: serializeError(error) })
  }
  if (json.length <= MAX_CONTEXT_CHARS) return json
  return `${json.slice(0, MAX_CONTEXT_CHARS)}… (truncated, ${json.length} chars total)`
}

function formatTime(date: Date): string {
  const pad = (value: number, width = 2) => String(value).padStart(width, '0')
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`
}

type WritableLevel = Exclude<LogLevel, 'silent'>

// console.debug в Chrome скрыт без режима Verbose, поэтому debug пишем через console.log.
const CONSOLE_METHOD: Record<WritableLevel, 'log' | 'info' | 'warn' | 'error'> = {
  debug: 'log',
  info: 'info',
  warn: 'warn',
  error: 'error',
}

export function formatLine(level: WritableLevel, module: string, message: string, context?: LogContext, now = new Date()): string {
  const tail = context && Object.keys(context).length > 0 ? ` ${stringifyContext(context)}` : ''
  return `${formatTime(now)} ${level.toUpperCase().padEnd(5)} [${module}] ${message}${tail}`
}

export function createLogger(module: string): Logger {
  const write = (level: WritableLevel, message: string, context?: LogContext) => {
    if (LEVEL_WEIGHT[level] < LEVEL_WEIGHT[currentLevel]) return
    console[CONSOLE_METHOD[level]](formatLine(level, module, message, context))
  }
  return {
    debug: (message, context) => write('debug', message, context),
    info: (message, context) => write('info', message, context),
    warn: (message, context) => write('warn', message, context),
    error: (message, context) => write('error', message, context),
  }
}

export interface ResolvedLogLevel {
  level: LogLevel
  source: 'query' | 'storage' | 'default'
  /** Ошибка доступа к localStorage, если запомнить или прочитать уровень не вышло. */
  storageError?: unknown
}

/** Определяет уровень логов из `?log=` или из localStorage. Ничего не пишет в консоль - это делает вызывающий код. */
export function resolveLogLevel(search: string, storage: Storage | null): ResolvedLogLevel {
  const fromQuery = new URLSearchParams(search).get('log')
  if (isLogLevel(fromQuery)) {
    try {
      if (fromQuery === DEFAULT_LOG_LEVEL) storage?.removeItem(LOG_LEVEL_STORAGE_KEY)
      else storage?.setItem(LOG_LEVEL_STORAGE_KEY, fromQuery)
      return { level: fromQuery, source: 'query' }
    } catch (error) {
      return { level: fromQuery, source: 'query', storageError: error }
    }
  }
  try {
    const stored = storage?.getItem(LOG_LEVEL_STORAGE_KEY)
    if (isLogLevel(stored)) return { level: stored, source: 'storage' }
    return { level: DEFAULT_LOG_LEVEL, source: 'default' }
  } catch (error) {
    return { level: DEFAULT_LOG_LEVEL, source: 'default', storageError: error }
  }
}
