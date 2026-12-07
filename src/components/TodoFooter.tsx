import { Broom } from '@phosphor-icons/react'
import { pluralize } from '../lib/plural'
import type { Filter } from '../features/todos/types'

interface TodoFooterProps {
  activeCount: number
  completedCount: number
  filter: Filter
  onFilterChange: (filter: Filter) => void
  onClearCompleted: () => void
}

const FILTERS: { value: Filter; label: string; count: (active: number, completed: number) => number }[] = [
  { value: 'all', label: 'Все', count: (active, completed) => active + completed },
  { value: 'active', label: 'Активные', count: (active) => active },
  { value: 'completed', label: 'Выполненные', count: (_active, completed) => completed },
]

/** Нижняя строка в духе статус-строки терминала: счётчик, фильтры, очистка. */
export function TodoFooter({ activeCount, completedCount, filter, onFilterChange, onClearCompleted }: TodoFooterProps) {
  return (
    <div className="todo-footer">
      <p className="todo-footer__counter" aria-live="polite">
        {pluralize(activeCount, ['Осталась', 'Осталось', 'Осталось'])} <strong>{activeCount}</strong>{' '}
        {pluralize(activeCount, ['задача', 'задачи', 'задач'])}
      </p>

      <div className="tabs" role="group" aria-label="Показать задачи">
        {FILTERS.map(({ value, label, count }) => (
          <button
            key={value}
            type="button"
            className="tabs__button"
            aria-pressed={filter === value}
            onClick={() => onFilterChange(value)}
          >
            {label}
            <span className="tabs__count" aria-hidden="true">
              {count(activeCount, completedCount)}
            </span>
          </button>
        ))}
      </div>

      <button
        type="button"
        className="button button--ghost todo-footer__clear"
        onClick={onClearCompleted}
        disabled={completedCount === 0}
      >
        <Broom weight="bold" size={16} aria-hidden="true" />
        Очистить выполненные
      </button>
    </div>
  )
}
