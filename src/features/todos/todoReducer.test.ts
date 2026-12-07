import { describe, expect, it } from 'vitest'
import { pluralize } from '../../lib/plural'
import { countActive, createId, filterTodos, normalizeTitle } from './todoModel'
import { todoReducer } from './todoReducer'
import { MAX_TITLE_LENGTH, type Todo } from './types'

const todo = (id: string, completed = false, title = `Задача ${id}`): Todo => ({ id, title, completed, createdAt: 1 })

describe('todoReducer', () => {
  it('adds a new task to the top of the list', () => {
    const next = todoReducer([todo('a')], { type: 'added', todo: todo('b') })
    expect(next.map((t) => t.id)).toEqual(['b', 'a'])
  })

  it('toggles only the target task', () => {
    const next = todoReducer([todo('a'), todo('b')], { type: 'toggled', id: 'b' })
    expect(next.map((t) => t.completed)).toEqual([false, true])
    expect(todoReducer(next, { type: 'toggled', id: 'b' })[1].completed).toBe(false)
  })

  it('edits the title', () => {
    const next = todoReducer([todo('a')], { type: 'edited', id: 'a', title: 'Новое' })
    expect(next[0].title).toBe('Новое')
  })

  it('removes a task', () => {
    const next = todoReducer([todo('a'), todo('b')], { type: 'removed', id: 'a' })
    expect(next.map((t) => t.id)).toEqual(['b'])
  })

  it('clears completed tasks', () => {
    const next = todoReducer([todo('a', true), todo('b'), todo('c', true)], { type: 'clearedCompleted' })
    expect(next.map((t) => t.id)).toEqual(['b'])
  })

  it('moves a task down and up by id', () => {
    const list = [todo('a'), todo('b'), todo('c'), todo('d')]
    expect(todoReducer(list, { type: 'reordered', activeId: 'a', overId: 'c' }).map((t) => t.id)).toEqual([
      'b',
      'c',
      'a',
      'd',
    ])
    expect(todoReducer(list, { type: 'reordered', activeId: 'd', overId: 'b' }).map((t) => t.id)).toEqual([
      'a',
      'd',
      'b',
      'c',
    ])
  })

  it('ignores reorder with unknown ids', () => {
    const list = [todo('a'), todo('b')]
    expect(todoReducer(list, { type: 'reordered', activeId: 'x', overId: 'a' })).toBe(list)
  })

  it('does not mutate the previous state', () => {
    const list = [todo('a'), todo('b')]
    const snapshot = structuredClone(list)
    todoReducer(list, { type: 'toggled', id: 'a' })
    todoReducer(list, { type: 'reordered', activeId: 'a', overId: 'b' })
    todoReducer(list, { type: 'restored', entries: [{ todo: todo('c'), index: 1 }] })
    expect(list).toEqual(snapshot)
  })
})

describe('todoReducer: restored (undo)', () => {
  const ids = (list: Todo[]) => list.map((t) => t.id)

  it('puts removed tasks back at their old places, in any entry order', () => {
    const left = [todo('a'), todo('c'), todo('e')]
    const entries = [
      { todo: todo('d', true), index: 3 },
      { todo: todo('b', true), index: 1 },
    ]
    const next = todoReducer(left, { type: 'restored', entries })
    expect(ids(next)).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(next[1].completed).toBe(true)
  })

  it('clamps an index that no longer fits the list', () => {
    const list = [todo('a')]
    expect(ids(todoReducer(list, { type: 'restored', entries: [{ todo: todo('z'), index: 10 }] }))).toEqual(['a', 'z'])
    expect(ids(todoReducer(list, { type: 'restored', entries: [{ todo: todo('z'), index: -3 }] }))).toEqual(['z', 'a'])
  })

  it('skips tasks that are already in the list (for example, restored in another tab)', () => {
    const list = [todo('a'), todo('b')]
    expect(todoReducer(list, { type: 'restored', entries: [{ todo: todo('a'), index: 0 }] })).toBe(list)
    expect(ids(todoReducer(list, { type: 'restored', entries: [] }))).toEqual(['a', 'b'])
  })
})

describe('normalizeTitle', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeTitle('   купить   хлеб \n ')).toBe('купить хлеб')
  })

  it('returns null for empty and whitespace-only input', () => {
    expect(normalizeTitle('')).toBeNull()
    expect(normalizeTitle('   \t\n ')).toBeNull()
  })

  it('cuts to the max length', () => {
    expect(normalizeTitle('я'.repeat(MAX_TITLE_LENGTH + 50))).toHaveLength(MAX_TITLE_LENGTH)
  })
})

describe('filterTodos and countActive', () => {
  const list = [todo('a'), todo('b', true), todo('c')]

  it('filters by status', () => {
    expect(filterTodos(list, 'all').map((t) => t.id)).toEqual(['a', 'b', 'c'])
    expect(filterTodos(list, 'active').map((t) => t.id)).toEqual(['a', 'c'])
    expect(filterTodos(list, 'completed').map((t) => t.id)).toEqual(['b'])
  })

  it('counts active tasks', () => {
    expect(countActive(list)).toBe(2)
    expect(countActive([])).toBe(0)
  })
})

describe('createId', () => {
  it('returns unique ids', () => {
    const ids = new Set(Array.from({ length: 100 }, () => createId()))
    expect(ids.size).toBe(100)
  })
})

describe('pluralize', () => {
  const forms = ['задача', 'задачи', 'задач'] as const

  it.each([
    [0, 'задач'],
    [1, 'задача'],
    [2, 'задачи'],
    [4, 'задачи'],
    [5, 'задач'],
    [11, 'задач'],
    [21, 'задача'],
    [22, 'задачи'],
    [111, 'задач'],
  ])('%i -> %s', (count, expected) => {
    expect(pluralize(count, forms)).toBe(expected)
  })
})
