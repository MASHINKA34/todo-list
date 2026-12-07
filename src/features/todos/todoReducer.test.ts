import { describe, expect, it } from 'vitest'
import { pluralize } from '../../lib/plural'
import { countActive, createId, filterTodos, normalizeTitle } from './todoModel'
import { removedEntry, todoReducer, type RemovedEntry } from './todoReducer'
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
    todoReducer(list, { type: 'restored', entries: [{ todo: todo('c'), index: 1, prevId: 'a', nextId: 'b' }] })
    expect(list).toEqual(snapshot)
  })
})

describe('todoReducer: restored (undo)', () => {
  const ids = (list: Todo[]) => list.map((t) => t.id)
  const restore = (list: Todo[], entries: RemovedEntry[]) => todoReducer(list, { type: 'restored', entries })

  it('remembers the neighbours of a removed task', () => {
    const list = [todo('a'), todo('b'), todo('c')]
    expect(removedEntry(list, 1)).toEqual({ todo: list[1], index: 1, prevId: 'a', nextId: 'c' })
    expect(removedEntry(list, 0)).toMatchObject({ prevId: null, nextId: 'b' })
    expect(removedEntry(list, 2)).toMatchObject({ prevId: 'b', nextId: null })
  })

  it('puts a task back after its old upper neighbour even if a new task was added on top', () => {
    const list = [todo('А'), todo('Б'), todo('В')]
    const entry = removedEntry(list, 1)
    const afterRemoveAndAdd = [todo('Г'), todo('А'), todo('В')]
    expect(ids(restore(afterRemoveAndAdd, [entry]))).toEqual(['Г', 'А', 'Б', 'В'])
  })

  it('prefers the upper neighbour when the neighbours were moved apart', () => {
    const list = [todo('a'), todo('b'), todo('c')]
    // После удаления b задачу c перетащили наверх: b встаёт под своим верхним соседом a.
    expect(ids(restore([todo('c'), todo('a')], [removedEntry(list, 1)]))).toEqual(['c', 'a', 'b'])
  })

  it('falls back to the lower neighbour, then to the old index', () => {
    const list = [todo('a'), todo('b'), todo('c')]
    // Первая задача: соседа сверху нет - ставим перед нижним.
    expect(ids(restore([todo('new'), todo('b'), todo('c')], [removedEntry(list, 0)]))).toEqual(['new', 'a', 'b', 'c'])
    // Оба соседа тоже удалены - старый индекс, обрезанный по длине списка.
    expect(ids(restore([todo('x')], [removedEntry(list, 1)]))).toEqual(['x', 'b'])
    expect(ids(restore([], [{ todo: todo('z'), index: -3, prevId: null, nextId: null }]))).toEqual(['z'])
  })

  it('restores several cleared tasks in their original order, also when they were next to each other', () => {
    const list = [todo('a', true), todo('b', true), todo('c'), todo('d', true), todo('e')]
    const entries = [3, 0, 1].map((index) => removedEntry(list, index))
    expect(ids(restore([todo('c'), todo('e')], entries))).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  it('after clearing several tasks in a row and adding a new one on top, puts the whole run back below it', () => {
    const list = [todo('А', true), todo('Б', true), todo('В')]
    const entries = [removedEntry(list, 0), removedEntry(list, 1)]
    // После очистки остался [В], сверху добавили Г.
    expect(ids(restore([todo('Г'), todo('В')], entries))).toEqual(['Г', 'А', 'Б', 'В'])
  })

  it('finds the lower anchor through a long run of cleared tasks in the middle of the list', () => {
    const list = [todo('x'), todo('a', true), todo('b', true), todo('c', true), todo('y')]
    const entries = [1, 2, 3].map((index) => removedEntry(list, index))
    // Верхний сосед x ушёл в другой вкладке: цепочка a -> b -> c приводит к нижнему соседу y.
    const current = [todo('n1'), todo('n2'), todo('n3'), todo('y')]
    expect(ids(restore(current, entries))).toEqual(['n1', 'n2', 'n3', 'a', 'b', 'c', 'y'])
  })

  it('skips tasks that are already in the list (for example, restored in another tab)', () => {
    const list = [todo('a'), todo('b')]
    expect(restore(list, [removedEntry(list, 0)])).toBe(list)
    expect(restore(list, [])).toBe(list)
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
