import { pluralize } from '../lib/plural'
import type { Filter } from '../features/todos/types'

interface TodoFooterProps {
  activeCount: number
  completedCount: number
  filter: Filter
  onFilterChange: (filter: Filter) => void
  onClearCompleted: () => void
}

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Все' },
  { value: 'active', label: 'Активные' },
  { value: 'completed', label: 'Выполненные' },
]

export function TodoFooter({ activeCount, completedCount, filter, onFilterChange, onClearCompleted }: TodoFooterProps) {
  return (
    <div className="todo-footer">
      <p className="todo-footer__counter" aria-live="polite">
        Осталось <strong>{activeCount}</strong> {pluralize(activeCount, ['задача', 'задачи', 'задач'])}
      </p>

      <div className="segmented" role="group" aria-label="Показать задачи">
        {FILTERS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className="segmented__button"
            aria-pressed={filter === value}
            onClick={() => onFilterChange(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <button type="button" className="button button--ghost" onClick={onClearCompleted} disabled={completedCount === 0}>
        Очистить выполненные
      </button>
    </div>
  )
}
