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
  const batch = new Map(toInsert.map((entry) => [entry.todo.id, entry]))
  const next = [...todos]
  for (const entry of toInsert) {
    next.splice(insertionIndex(next, entry, batch), 0, entry.todo)
  }
  return next
}

function insertionIndex(todos: Todo[], entry: RemovedEntry, batch: Map<string, RemovedEntry>): number {
  const position = (id: string | null) => (id === null ? -1 : todos.findIndex((todo) => todo.id === id))
  const prev = position(entry.prevId)
  if (prev !== -1) return prev + 1
  // Нижний сосед мог быть удалён той же очисткой и ещё не вернуться. Тогда идём по цепочке
  // нижних соседей внутри пачки до первой задачи, которая уже в списке: А -> Б -> В.
  const visited = new Set<string>()
  let nextId = entry.nextId
  while (nextId !== null && !visited.has(nextId)) {
    const at = position(nextId)
    if (at !== -1) return at
    visited.add(nextId)
    nextId = batch.get(nextId)?.nextId ?? null
  }
  return Math.min(Math.max(entry.index, 0), todos.length)
}
