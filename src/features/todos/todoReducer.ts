import type { Todo } from './types'

/** Удалённая задача и её место в списке - чтобы «Вернуть» поставило её туда же. */
export interface RemovedEntry {
  todo: Todo
  /** Индекс в момент удаления - запасной вариант, если обоих соседей уже нет. */
  index: number
  /** Соседи сверху и снизу в момент удаления. Список мог измениться, а соседи - нет. */
  prevId: string | null
  nextId: string | null
}

/** Запись для «Вернуть»: задача, её индекс и соседи в списке до удаления. */
export function removedEntry(todos: Todo[], index: number): RemovedEntry {
  return {
    todo: todos[index],
    index,
    prevId: todos[index - 1]?.id ?? null,
    nextId: todos[index + 1]?.id ?? null,
  }
}

export type TodoAction =
  | { type: 'added'; todo: Todo }
  | { type: 'toggled'; id: string }
  | { type: 'edited'; id: string; title: string }
  | { type: 'removed'; id: string }
  | { type: 'clearedCompleted' }
  | { type: 'reordered'; activeId: string; overId: string }
  | { type: 'restored'; entries: RemovedEntry[] }

/** Чистая функция без побочных эффектов: логи и сохранение живут в хуке useTodos. */
export function todoReducer(todos: Todo[], action: TodoAction): Todo[] {
  switch (action.type) {
    case 'added':
      return [action.todo, ...todos]
    case 'toggled':
      return todos.map((todo) => (todo.id === action.id ? { ...todo, completed: !todo.completed } : todo))
    case 'edited':
      return todos.map((todo) => (todo.id === action.id ? { ...todo, title: action.title } : todo))
    case 'removed':
      return todos.filter((todo) => todo.id !== action.id)
    case 'clearedCompleted':
      return todos.filter((todo) => !todo.completed)
    case 'reordered':
      return moveById(todos, action.activeId, action.overId)
    case 'restored':
      return restoreEntries(todos, action.entries)
  }
}

function moveById(todos: Todo[], activeId: string, overId: string): Todo[] {
  const from = todos.findIndex((todo) => todo.id === activeId)
  const to = todos.findIndex((todo) => todo.id === overId)
  if (from === -1 || to === -1 || from === to) return todos
  const next = [...todos]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

/**
 * Возвращает задачи к прежним соседям: после верхнего соседа, иначе перед нижним, иначе по старому индексу.
 * Так порядок верный, даже если после удаления сверху добавили новую задачу.
 * Записи идут по возрастанию индекса: при очистке нескольких подряд верхний сосед успевает вернуться первым.
 */
function restoreEntries(todos: Todo[], entries: RemovedEntry[]): Todo[] {
  const existing = new Set(todos.map((todo) => todo.id))
  const toInsert = [...entries].filter((entry) => !existing.has(entry.todo.id)).sort((a, b) => a.index - b.index)
  if (toInsert.length === 0) return todos
  const next = [...todos]
  for (const entry of toInsert) {
    next.splice(insertionIndex(next, entry), 0, entry.todo)
  }
  return next
}

function insertionIndex(todos: Todo[], { index, prevId, nextId }: RemovedEntry): number {
  const prev = prevId === null ? -1 : todos.findIndex((todo) => todo.id === prevId)
  if (prev !== -1) return prev + 1
  const next = nextId === null ? -1 : todos.findIndex((todo) => todo.id === nextId)
  if (next !== -1) return next
  return Math.min(Math.max(index, 0), todos.length)
}
