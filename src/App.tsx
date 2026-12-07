import { useMemo, useRef, useState } from 'react'
import { CursorSpotlight } from './components/CursorSpotlight'
import { ThemeToggle } from './components/ThemeToggle'
import { TodoFooter } from './components/TodoFooter'
import { TodoForm } from './components/TodoForm'
import { TodoList } from './components/TodoList'
import { UndoToast } from './components/UndoToast'
import { useTheme } from './features/theme/useTheme'
import { countActive, filterTodos } from './features/todos/todoModel'
import type { RemovedEntry } from './features/todos/todoReducer'
import type { Filter } from './features/todos/types'
import { useTodos } from './features/todos/useTodos'
import { celebrate } from './lib/celebrate'
import { createLogger } from './lib/logger'
import { pluralize } from './lib/plural'
import './App.css'

const log = createLogger('app')

const dateFormatter = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })

const STORAGE_MESSAGES = {
  unavailable: 'Браузер не даёт сохранять данные (например, запрещены cookie). Задачи пропадут после закрытия вкладки.',
  'save-failed': 'Не удалось сохранить изменения в браузере. Задачи могут пропасть после обновления страницы.',
} as const

/** Ширина текстовой полосы прогресса в символах. */
const PROGRESS_CELLS = 20

interface UndoState {
  key: number
  message: string
  entries: RemovedEntry[]
}

export default function App() {
  const { todos, problem, addTodo, toggleTodo, editTodo, removeTodo, clearCompleted, restoreTodos, reorderTodos } =
    useTodos()
  const { theme, toggleTheme } = useTheme()
  const [filter, setFilter] = useState<Filter>('all')
  const [undo, setUndo] = useState<UndoState | null>(null)
  const [today] = useState(() => dateFormatter.format(new Date()))
  // Новый ключ на каждое удаление: плашка пересоздаётся и её таймер начинается заново.
  const undoSeqRef = useRef(0)

  const visibleTodos = useMemo(() => filterTodos(todos, filter), [todos, filter])
  const activeCount = useMemo(() => countActive(todos), [todos])
  const completedCount = todos.length - activeCount
  const progress = todos.length === 0 ? 0 : Math.round((completedCount / todos.length) * 100)
  const filledCells = Math.round((progress / 100) * PROGRESS_CELLS)

  const changeFilter = (next: Filter) => {
    if (next === filter) return
    log.info('filter changed', { from: filter, to: next })
    setFilter(next)
  }

  // Новая задача всегда активная: под фильтром «Выполненные» она бы не появилась, и казалось бы, что ничего не добавилось.
  const handleAdd = (title: string) => {
    const added = addTodo(title)
    if (added && filter === 'completed') {
      log.info('filter switched to all: new task would be hidden by the completed filter')
      setFilter('all')
    }
    return added
  }

  const handleToggle = (id: string) => {
    const result = toggleTodo(id)
    if (result?.completed && result.remainingActive === 0) {
      log.info('all tasks completed, celebrating', { total: todos.length })
      void celebrate(theme)
    }
  }

  const offerUndo = (message: string, entries: RemovedEntry[]) => {
    if (undo) log.info('previous undo replaced, its removal is now final', { removed: undo.entries.length })
    log.info('undo offered', { message, removed: entries.length })
    undoSeqRef.current += 1
    setUndo({ key: undoSeqRef.current, message, entries })
  }

  const handleRemove = (id: string) => {
    const entry = removeTodo(id)
    if (entry) offerUndo('Задача удалена', [entry])
    return entry !== null
  }

  const handleClearCompleted = () => {
    const entries = clearCompleted()
    if (entries.length > 0) {
      const count = entries.length
      const verb = pluralize(count, ['Удалена', 'Удалено', 'Удалено'])
      offerUndo(`${verb} ${count} ${pluralize(count, ['задача', 'задачи', 'задач'])}`, entries)
    }
  }

  const handleUndo = () => {
    if (!undo) return
    log.info('undo requested', { restoring: undo.entries.length })
    restoreTodos(undo.entries)
    setUndo(null)
  }

  const handleUndoDismiss = (reason: 'timeout' | 'closed') => {
    log.info('undo dismissed, removal is final', { reason, removed: undo?.entries.length ?? 0 })
    setUndo(null)
  }

  return (
    <>
      <CursorSpotlight />
      <div className="app">
        <header className="app-header">
          <div>
            <h1 className="app-header__title">
              <span className="app-header__prompt" aria-hidden="true">
                &gt;
              </span>
              Список задач
              <span className="caret" aria-hidden="true" />
            </h1>
            <p className="app-header__date">
              <span aria-hidden="true">// </span>
              {today}
            </p>
          </div>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </header>

        <main className="card">
          <TodoForm onAdd={handleAdd} />

          {problem && (
            <p className="banner" role="alert">
              {STORAGE_MESSAGES[problem]}
            </p>
          )}

          {todos.length > 0 && (
            <div
              className="progress"
              role="progressbar"
              aria-label="Прогресс"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              aria-valuetext={`Выполнено ${completedCount} из ${todos.length}`}
            >
              <span className="progress__label">
                Выполнено {completedCount}/{todos.length}
              </span>
              <span className="progress__bar" aria-hidden="true">
                <span className="progress__fill">{'█'.repeat(filledCells)}</span>
                {'░'.repeat(PROGRESS_CELLS - filledCells)}
              </span>
              <span className="progress__value">{progress}%</span>
            </div>
          )}

          <TodoList
            todos={visibleTodos}
            filter={filter}
            totalCount={todos.length}
            onToggle={handleToggle}
            onEdit={editTodo}
            onRemove={handleRemove}
            onReorder={reorderTodos}
          />

          {todos.length > 0 && (
            <TodoFooter
              activeCount={activeCount}
              completedCount={completedCount}
              filter={filter}
              onFilterChange={changeFilter}
              onClearCompleted={handleClearCompleted}
            />
          )}
        </main>

        <footer className="app-footer">
          <p>// задачи хранятся только в этом браузере</p>
          <p className="app-footer__hint">
            // двойной клик - редактировать · точки слева - перетащить · ctrl+z - вернуть удалённое
          </p>
        </footer>
      </div>

      {undo && <UndoToast key={undo.key} message={undo.message} onUndo={handleUndo} onDismiss={handleUndoDismiss} />}
    </>
  )
}
