import { useMemo, useState } from 'react'
import { ThemeToggle } from './components/ThemeToggle'
import { TodoFooter } from './components/TodoFooter'
import { TodoForm } from './components/TodoForm'
import { TodoList } from './components/TodoList'
import { useTheme } from './features/theme/useTheme'
import { countActive, filterTodos } from './features/todos/todoModel'
import type { Filter } from './features/todos/types'
import { useTodos } from './features/todos/useTodos'
import { createLogger } from './lib/logger'
import './App.css'

const log = createLogger('app')

const dateFormatter = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })

const STORAGE_MESSAGES = {
  unavailable: 'Браузер не даёт сохранять данные (например, запрещены cookie). Задачи пропадут после закрытия вкладки.',
  'save-failed': 'Не удалось сохранить изменения в браузере. Задачи могут пропасть после обновления страницы.',
} as const

export default function App() {
  const { todos, problem, addTodo, toggleTodo, editTodo, removeTodo, clearCompleted, reorderTodos } = useTodos()
  const { theme, toggleTheme } = useTheme()
  const [filter, setFilter] = useState<Filter>('all')
  const [today] = useState(() => dateFormatter.format(new Date()))

  const visibleTodos = useMemo(() => filterTodos(todos, filter), [todos, filter])
  const activeCount = useMemo(() => countActive(todos), [todos])
  const completedCount = todos.length - activeCount
  const progress = todos.length === 0 ? 0 : Math.round((completedCount / todos.length) * 100)

  const changeFilter = (next: Filter) => {
    if (next === filter) return
    log.info('filter changed', { from: filter, to: next })
    setFilter(next)
  }

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1 className="app-header__title">Список задач</h1>
          <p className="app-header__date">{today}</p>
        </div>
        <ThemeToggle theme={theme} onToggle={toggleTheme} />
      </header>

      <main className="card">
        <TodoForm onAdd={addTodo} />

        {problem && (
          <p className="banner" role="alert">
            {STORAGE_MESSAGES[problem]}
          </p>
        )}

        {todos.length > 0 && (
          <div className="progress">
            <div className="progress__label">
              <span>
                Выполнено {completedCount} из {todos.length}
              </span>
              <span>{progress}%</span>
            </div>
            <div
              className="progress__track"
              role="progressbar"
              aria-label="Прогресс"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <div className="progress__bar" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        <TodoList
          todos={visibleTodos}
          filter={filter}
          totalCount={todos.length}
          onToggle={toggleTodo}
          onEdit={editTodo}
          onRemove={removeTodo}
          onReorder={reorderTodos}
        />

        {todos.length > 0 && (
          <TodoFooter
            activeCount={activeCount}
            completedCount={completedCount}
            filter={filter}
            onFilterChange={changeFilter}
            onClearCompleted={clearCompleted}
          />
        )}
      </main>

      <footer className="app-footer">
        <p>Задачи хранятся только в этом браузере.</p>
        <p className="app-footer__hint">Двойной клик по задаче - редактировать, за точки слева - перетащить.</p>
      </footer>
    </div>
  )
}
