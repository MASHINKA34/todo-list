import { useCallback, useEffect, useRef, useState } from 'react'
import { getLocalStorage } from '../../lib/browserStorage'
import { createLogger, serializeError } from '../../lib/logger'
import { countActive, createId, normalizeTitle } from './todoModel'
import { removedEntry, todoReducer, type RemovedEntry, type TodoAction } from './todoReducer'
import { TODOS_STORAGE_KEY, loadTodos, parseStoredTodos, saveTodos, serializeTodos } from './storage'
import type { Todo } from './types'

const log = createLogger('todos')

export type StorageProblem = 'unavailable' | 'save-failed' | null

export interface ToggleResult {
  /** Новое состояние задачи. */
  completed: boolean
  /** Сколько активных задач осталось после переключения. */
  remainingActive: number
}

interface InitialState {
  todos: Todo[]
  storage: Storage | null
  problem: StorageProblem
  serialized: string
}

function loadInitialState(): InitialState {
  const access = getLocalStorage()
  if (!access.storage) {
    log.warn('localStorage unavailable, tasks will live only until the page is closed', {
      error: serializeError(access.error),
    })
    return { todos: [], storage: null, problem: 'unavailable', serialized: serializeTodos([]) }
  }

  const startedAt = performance.now()
  const result = loadTodos(access.storage)
  const ms = Math.round(performance.now() - startedAt)
  switch (result.status) {
    case 'ok':
      log.info('tasks loaded from localStorage', {
        key: TODOS_STORAGE_KEY,
        total: result.todos.length,
        active: countActive(result.todos),
        skippedInvalid: result.skipped,
        bytes: result.rawLength,
        ms,
      })
      if (result.skipped > 0) {
        log.warn('some stored tasks were invalid and skipped', { skipped: result.skipped, kept: result.todos.length })
      }
      break
    case 'corrupt':
      log.warn('stored tasks are corrupt, starting with an empty list', {
        key: TODOS_STORAGE_KEY,
        reason: result.reason,
        bytes: result.rawLength,
        backupSaved: result.backupSaved,
      })
      break
    case 'read-failed':
      log.error('failed to read tasks from localStorage, starting with an empty list', {
        key: TODOS_STORAGE_KEY,
        error: serializeError(result.error),
      })
      break
    case 'unavailable':
      break
  }
  return {
    todos: result.todos,
    storage: access.storage,
    problem: null,
    serialized: serializeTodos(result.todos),
  }
}

/**
 * Состояние списка задач. Каждое действие сразу сохраняется в localStorage
 * (в обработчике, а не в эффекте: так сохранение и его ошибка привязаны к конкретному действию).
 */
export function useTodos() {
  const [initial] = useState(loadInitialState)
  const [todos, setTodos] = useState(initial.todos)
  const [problem, setProblem] = useState<StorageProblem>(initial.problem)
  // Актуальный список для обработчиков: обновляется синхронно, без ожидания перерисовки.
  const todosRef = useRef(initial.todos)
  const lastSerializedRef = useRef(initial.serialized)

  const persist = useCallback(
    (next: Todo[]) => {
      const serialized = serializeTodos(next)
      if (serialized === lastSerializedRef.current) return
      lastSerializedRef.current = serialized

      if (!initial.storage) {
        log.debug('skip save: localStorage unavailable', { total: next.length })
        return
      }
      const startedAt = performance.now()
      const result = saveTodos(initial.storage, serialized)
      const ms = Math.round(performance.now() - startedAt)
      if (result.ok) {
        log.debug('tasks saved to localStorage', { total: next.length, active: countActive(next), bytes: result.bytes, ms })
        setProblem((current) => (current === 'save-failed' ? null : current))
        return
      }
      log.error('failed to save tasks to localStorage', {
        key: TODOS_STORAGE_KEY,
        total: next.length,
        bytes: serialized.length,
        error: serializeError(result.error),
      })
      setProblem('save-failed')
    },
    [initial.storage],
  )

  const apply = useCallback(
    (action: TodoAction) => {
      const next = todoReducer(todosRef.current, action)
      if (next === todosRef.current) return
      todosRef.current = next
      setTodos(next)
      persist(next)
    },
    [persist],
  )

  // Если список поменяли в другой вкладке, подтягиваем изменения.
  useEffect(() => {
    const storage = initial.storage
    if (!storage) return
    const onStorage = (event: StorageEvent) => {
      if (event.key !== TODOS_STORAGE_KEY || event.storageArea !== storage) return
      const parsed = parseStoredTodos(event.newValue)
      if (parsed.corrupt) {
        log.warn('ignored change from another tab: data is corrupt', { reason: parsed.reason })
        return
      }
      log.info('tasks updated from another tab', { total: parsed.todos.length, skippedInvalid: parsed.skipped })
      lastSerializedRef.current = event.newValue ?? serializeTodos([])
      todosRef.current = parsed.todos
      setTodos(parsed.todos)
    }
    window.addEventListener('storage', onStorage)
    log.debug('listening for changes from other tabs')
    return () => window.removeEventListener('storage', onStorage)
  }, [initial.storage])

  const addTodo = useCallback(
    (rawTitle: string): boolean => {
      const title = normalizeTitle(rawTitle)
      if (!title) {
        log.debug('add rejected: title is empty after trimming', { rawLength: rawTitle.length })
        return false
      }
      const todo: Todo = { id: createId(), title, completed: false, createdAt: Date.now() }
      apply({ type: 'added', todo })
      log.info('task added', { id: todo.id, titleLength: title.length, total: todosRef.current.length })
      log.debug('task title', { id: todo.id, title })
      return true
    },
    [apply],
  )

  const toggleTodo = useCallback(
    (id: string): ToggleResult | null => {
      const todo = todosRef.current.find((item) => item.id === id)
      if (!todo) {
        log.warn('toggle ignored: task not found', { id })
        return null
      }
      apply({ type: 'toggled', id })
      const result: ToggleResult = { completed: !todo.completed, remainingActive: countActive(todosRef.current) }
      log.info('task toggled', { id, completed: result.completed, remainingActive: result.remainingActive })
      return result
    },
    [apply],
  )

  const editTodo = useCallback(
    (id: string, rawTitle: string): boolean => {
      const todo = todosRef.current.find((item) => item.id === id)
      if (!todo) {
        log.warn('edit ignored: task not found', { id })
        return false
      }
      const title = normalizeTitle(rawTitle)
      if (!title) {
        log.debug('edit rejected: title is empty, keeping the old one', { id })
        return false
      }
      if (title === todo.title) {
        log.debug('edit skipped: title unchanged', { id })
        return true
      }
      apply({ type: 'edited', id, title })
      log.info('task edited', { id, oldLength: todo.title.length, newLength: title.length })
      return true
    },
    [apply],
  )

  /** Возвращает удалённую задачу с её местом, чтобы её можно было вернуть. */
  const removeTodo = useCallback(
    (id: string): RemovedEntry | null => {
      const index = todosRef.current.findIndex((item) => item.id === id)
      if (index === -1) {
        log.warn('remove ignored: task not found', { id })
        return null
      }
      const entry = removedEntry(todosRef.current, index)
      apply({ type: 'removed', id })
      log.info('task removed', {
        id,
        index,
        prevId: entry.prevId,
        nextId: entry.nextId,
        wasCompleted: entry.todo.completed,
        total: todosRef.current.length,
      })
      return entry
    },
    [apply],
  )

  const clearCompleted = useCallback((): RemovedEntry[] => {
    const list = todosRef.current
    const entries = list.flatMap((todo, index) => (todo.completed ? [removedEntry(list, index)] : []))
    if (entries.length === 0) {
      log.debug('clear completed skipped: nothing to clear')
      return []
    }
    apply({ type: 'clearedCompleted' })
    log.info('completed tasks cleared', { removed: entries.length, left: todosRef.current.length })
    return entries
  }, [apply])

  const restoreTodos = useCallback(
    (entries: RemovedEntry[]) => {
      if (entries.length === 0) {
        log.debug('restore skipped: nothing to restore')
        return
      }
      const before = todosRef.current.length
      apply({ type: 'restored', entries })
      const restored = todosRef.current.length - before
      log.info('tasks restored after undo', {
        requested: entries.length,
        restored,
        ids: entries.map((entry) => entry.todo.id),
        total: todosRef.current.length,
      })
      if (restored < entries.length) {
        log.warn('some tasks were not restored: already in the list', { skipped: entries.length - restored })
      }
    },
    [apply],
  )

  const reorderTodos = useCallback(
    (activeId: string, overId: string) => {
      const list = todosRef.current
      const from = list.findIndex((todo) => todo.id === activeId)
      const to = list.findIndex((todo) => todo.id === overId)
      if (from === -1 || to === -1) {
        log.warn('reorder ignored: task not found', { activeId, overId, from, to })
        return
      }
      if (from === to) {
        log.debug('reorder skipped: same position', { id: activeId, index: from })
        return
      }
      apply({ type: 'reordered', activeId, overId })
      log.info('task moved', { id: activeId, from, to })
    },
    [apply],
  )

  return { todos, problem, addTodo, toggleTodo, editTodo, removeTodo, clearCompleted, restoreTodos, reorderTodos }
}
