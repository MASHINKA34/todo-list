import type { Todo } from './types'

/** Удалённая задача и её место в списке - чтобы «Вернуть» поставило её туда же. */
export interface RemovedEntry {
  todo: Todo
  index: number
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

/** Вставляет задачи на прежние места по возрастанию индекса: так восстанавливается исходный порядок. */
function restoreEntries(todos: Todo[], entries: RemovedEntry[]): Todo[] {
  const existing = new Set(todos.map((todo) => todo.id))
  const toInsert = [...entries].filter((entry) => !existing.has(entry.todo.id)).sort((a, b) => a.index - b.index)
  if (toInsert.length === 0) return todos
  const next = [...todos]
  for (const { todo, index } of toInsert) {
    next.splice(Math.min(Math.max(index, 0), next.length), 0, todo)
  }
  return next
}
