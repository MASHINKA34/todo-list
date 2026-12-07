import type { Todo } from './types'

export type TodoAction =
  | { type: 'added'; todo: Todo }
  | { type: 'toggled'; id: string }
  | { type: 'edited'; id: string; title: string }
  | { type: 'removed'; id: string }
  | { type: 'clearedCompleted' }
  | { type: 'reordered'; activeId: string; overId: string }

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
