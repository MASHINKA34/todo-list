import { MAX_TITLE_LENGTH, type Todo } from './types'

/** Ключ с версией схемы: если формат данных поменяется, старые записи не сломают новую версию. */
export const TODOS_STORAGE_KEY = 'todo-list/v1'
export const CORRUPT_BACKUP_KEY = `${TODOS_STORAGE_KEY}:corrupt-backup`
const SCHEMA_VERSION = 1

interface StoredTodos {
  version: typeof SCHEMA_VERSION
  todos: Todo[]
}

export interface ParseResult {
  todos: Todo[]
  /** Сколько записей отброшено как битые или повторные. */
  skipped: number
  /** Строка вообще не разбирается как наши данные. */
  corrupt: boolean
  reason?: string
}

export function serializeTodos(todos: readonly Todo[]): string {
  const data: StoredTodos = { version: SCHEMA_VERSION, todos: [...todos] }
  return JSON.stringify(data)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function toTodo(value: unknown): Todo | null {
  if (!isRecord(value)) return null
  const { id, title, completed, createdAt } = value
  if (typeof id !== 'string' || id.length === 0) return null
  if (typeof title !== 'string' || title.trim().length === 0) return null
  if (typeof completed !== 'boolean') return null
  if (typeof createdAt !== 'number' || !Number.isFinite(createdAt)) return null
  return { id, title: title.slice(0, MAX_TITLE_LENGTH), completed, createdAt }
}

/** Разбирает то, что лежит в localStorage. Никогда не бросает: битые данные не должны ронять сайт. */
export function parseStoredTodos(raw: string | null): ParseResult {
  if (raw === null) return { todos: [], skipped: 0, corrupt: false }

  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch (error) {
    return { todos: [], skipped: 0, corrupt: true, reason: `invalid JSON: ${(error as Error).message}` }
  }

  if (!isRecord(data) || data.version !== SCHEMA_VERSION || !Array.isArray(data.todos)) {
    return { todos: [], skipped: 0, corrupt: true, reason: 'unexpected shape or schema version' }
  }

  const seen = new Set<string>()
  const todos: Todo[] = []
  let skipped = 0
  for (const item of data.todos) {
    const todo = toTodo(item)
    if (!todo || seen.has(todo.id)) {
      skipped += 1
      continue
    }
    seen.add(todo.id)
    todos.push(todo)
  }
  return { todos, skipped, corrupt: false }
}

export type LoadResult =
  | { status: 'unavailable'; todos: Todo[] }
  | { status: 'read-failed'; todos: Todo[]; error: unknown }
  | { status: 'ok'; todos: Todo[]; skipped: number; rawLength: number }
  | { status: 'corrupt'; todos: Todo[]; reason: string; rawLength: number; backupSaved: boolean }

export function loadTodos(storage: Storage | null): LoadResult {
  if (!storage) return { status: 'unavailable', todos: [] }

  let raw: string | null
  try {
    raw = storage.getItem(TODOS_STORAGE_KEY)
  } catch (error) {
    return { status: 'read-failed', todos: [], error }
  }

  const parsed = parseStoredTodos(raw)
  if (!parsed.corrupt) {
    return { status: 'ok', todos: parsed.todos, skipped: parsed.skipped, rawLength: raw?.length ?? 0 }
  }

  return {
    status: 'corrupt',
    todos: [],
    reason: parsed.reason ?? 'unknown',
    rawLength: raw?.length ?? 0,
    backupSaved: backupCorrupt(storage, raw ?? ''),
  }
}

/** Битую строку не теряем: кладём копию рядом, чтобы её можно было достать руками. Результат логирует вызывающий код. */
function backupCorrupt(storage: Storage, raw: string): boolean {
  try {
    storage.setItem(CORRUPT_BACKUP_KEY, raw)
    return true
  } catch {
    return false
  }
}

export type SaveResult = { ok: true; bytes: number } | { ok: false; error: unknown }

export function saveTodos(storage: Storage, serialized: string): SaveResult {
  try {
    storage.setItem(TODOS_STORAGE_KEY, serialized)
    return { ok: true, bytes: serialized.length }
  } catch (error) {
    return { ok: false, error }
  }
}
