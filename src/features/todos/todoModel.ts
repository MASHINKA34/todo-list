import { MAX_TITLE_LENGTH, type Filter, type Todo } from './types'

/** Убирает лишние пробелы и обрезает до лимита. Пустой результат - `null`: такую задачу не сохраняем. */
export function normalizeTitle(raw: string): string | null {
  const title = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE_LENGTH).trim()
  return title.length > 0 ? title : null
}

export function filterTodos(todos: readonly Todo[], filter: Filter): Todo[] {
  switch (filter) {
    case 'active':
      return todos.filter((todo) => !todo.completed)
    case 'completed':
      return todos.filter((todo) => todo.completed)
    default:
      return [...todos]
  }
}

export function countActive(todos: readonly Todo[]): number {
  return todos.reduce((count, todo) => (todo.completed ? count : count + 1), 0)
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // Запасной вариант для старых браузеров и страниц без HTTPS, где randomUUID недоступен.
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
