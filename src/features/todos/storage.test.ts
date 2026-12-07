import { describe, expect, it, vi } from 'vitest'
import {
  CORRUPT_BACKUP_KEY,
  TODOS_STORAGE_KEY,
  loadTodos,
  parseStoredTodos,
  saveTodos,
  serializeTodos,
} from './storage'
import type { Todo } from './types'

const sample: Todo[] = [
  { id: '1', title: 'Первая', completed: false, createdAt: 1000 },
  { id: '2', title: 'Вторая', completed: true, createdAt: 2000 },
]

describe('parseStoredTodos', () => {
  it('round-trips serialized tasks', () => {
    expect(parseStoredTodos(serializeTodos(sample))).toEqual({ todos: sample, skipped: 0, corrupt: false })
  })

  it('treats missing data as an empty list', () => {
    expect(parseStoredTodos(null)).toEqual({ todos: [], skipped: 0, corrupt: false })
  })

  it('marks invalid JSON as corrupt', () => {
    const result = parseStoredTodos('{not json')
    expect(result.corrupt).toBe(true)
    expect(result.todos).toEqual([])
    expect(result.reason).toMatch(/invalid JSON/)
  })

  it('marks unknown schema version as corrupt', () => {
    expect(parseStoredTodos(JSON.stringify({ version: 99, todos: [] })).corrupt).toBe(true)
    expect(parseStoredTodos(JSON.stringify([1, 2, 3])).corrupt).toBe(true)
  })

  it('skips invalid and duplicate items but keeps the valid ones', () => {
    const raw = JSON.stringify({
      version: 1,
      todos: [
        sample[0],
        { id: '', title: 'без id', completed: false, createdAt: 1 },
        { id: '3', title: '   ', completed: false, createdAt: 1 },
        { id: '4', title: 'ok', completed: 'yes', createdAt: 1 },
        { id: '5', title: 'ok', completed: false, createdAt: Number.NaN },
        null,
        sample[0],
        sample[1],
      ],
    })
    const result = parseStoredTodos(raw)
    expect(result.todos).toEqual(sample)
    expect(result.skipped).toBe(6)
    expect(result.corrupt).toBe(false)
  })
})

describe('loadTodos', () => {
  it('reports unavailable storage', () => {
    expect(loadTodos(null)).toEqual({ status: 'unavailable', todos: [] })
  })

  it('loads saved tasks', () => {
    localStorage.setItem(TODOS_STORAGE_KEY, serializeTodos(sample))
    const result = loadTodos(localStorage)
    expect(result.status).toBe('ok')
    expect(result.todos).toEqual(sample)
  })

  it('backs up corrupt data instead of losing it', () => {
    localStorage.setItem(TODOS_STORAGE_KEY, 'garbage')
    const result = loadTodos(localStorage)
    expect(result).toMatchObject({ status: 'corrupt', todos: [], backupSaved: true })
    expect(localStorage.getItem(CORRUPT_BACKUP_KEY)).toBe('garbage')
  })

  it('handles a storage that throws on read', () => {
    const broken = { getItem: vi.fn(() => { throw new Error('SecurityError') }) } as unknown as Storage
    expect(loadTodos(broken)).toMatchObject({ status: 'read-failed', todos: [] })
  })
})

describe('saveTodos', () => {
  it('writes serialized tasks', () => {
    const serialized = serializeTodos(sample)
    expect(saveTodos(localStorage, serialized)).toEqual({ ok: true, bytes: serialized.length })
    expect(localStorage.getItem(TODOS_STORAGE_KEY)).toBe(serialized)
  })

  it('returns the error when the quota is exceeded', () => {
    const quotaError = new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    const full = { setItem: vi.fn(() => { throw quotaError }) } as unknown as Storage
    expect(saveTodos(full, '[]')).toEqual({ ok: false, error: quotaError })
  })
})
