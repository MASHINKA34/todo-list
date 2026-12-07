import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type ScreenReaderInstructions,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers'
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { TerminalWindow } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import type { Filter, Todo } from '../features/todos/types'
import { createLogger } from '../lib/logger'
import { prefersReducedMotion } from '../lib/motion'
import { LEAVE_ANIMATION_MS, TodoItem } from './TodoItem'

const log = createLogger('todo-list')

interface TodoListProps {
  todos: Todo[]
  filter: Filter
  totalCount: number
  onToggle: (id: string) => void
  onEdit: (id: string, title: string) => boolean
  /** Удаляет задачу из данных и сохраняет сразу. false - задачи уже нет. */
  onRemove: (id: string) => boolean
  onReorder: (activeId: string, overId: string) => void
}

/** Строка уже удалённой задачи, которая ещё доигрывает анимацию исчезновения. */
interface ExitingRow {
  /** Порядковый номер призрака: по нему таймер находит свою строку. */
  seq: number
  todo: Todo
  /** Место строки в отрисованном списке (вместе с другими исчезающими) в момент удаления. */
  index: number
  /** Под каким фильтром удалили: после смены фильтра призрак не показываем. */
  filter: Filter
}

interface Row {
  todo: Todo
  leaving: boolean
}

/** Видимые задачи плюс исчезающие строки на своих местах. */
function buildRows(todos: Todo[], exiting: ExitingRow[], filter: Filter): Row[] {
  const rows: Row[] = todos.map((todo) => ({ todo, leaving: false }))
  const present = new Set(todos.map((todo) => todo.id))
  const ghosts = exiting
    .filter((row) => row.filter === filter && !present.has(row.todo.id))
    .sort((a, b) => a.index - b.index)
  for (const ghost of ghosts) {
    rows.splice(Math.min(ghost.index, rows.length), 0, { todo: ghost.todo, leaving: true })
  }
  return rows
}

// Задачу можно двигать только по вертикали и только в пределах списка: за край её не утащить.
const DRAG_MODIFIERS = [restrictToVerticalAxis, restrictToParentElement]

const screenReaderInstructions: ScreenReaderInstructions = {
  draggable:
    'Чтобы переместить задачу, нажмите пробел или Enter. Стрелками вверх и вниз выберите новое место, ' +
    'затем снова пробел или Enter. Escape - отменить перемещение.',
}

const EMPTY_TEXT: Record<Filter, { title: string; hint: string }> = {
  all: { title: 'Задач пока нет', hint: 'Добавьте первую - она появится здесь и сохранится в браузере.' },
  active: { title: 'Активных задач нет', hint: 'Всё сделано. Можно добавить что-нибудь новое.' },
  completed: { title: 'Выполненных задач нет', hint: 'Отметьте задачу галочкой, и она появится здесь.' },
}

export function TodoList({ todos, filter, totalCount, onToggle, onEdit, onRemove, onReorder }: TodoListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const [exiting, setExiting] = useState<ExitingRow[]>([])
  const timersRef = useRef(new Set<number>())
  const seqRef = useRef(0)

  useEffect(() => {
    const timers = timersRef.current
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [])

  const rows = buildRows(todos, exiting, filter)

  // Удаление попадает в данные и в localStorage сразу. Строка ещё 180 мс видна как «призрак» с анимацией,
  // поэтому обновление страницы в эти миллисекунды задачу уже не вернёт.
  const handleRemove = (id: string) => {
    const index = rows.findIndex((row) => row.todo.id === id && !row.leaving)
    const removed = onRemove(id)
    if (!removed || index === -1 || prefersReducedMotion()) return
    seqRef.current += 1
    const seq = seqRef.current
    // Призрак задачи, которую вернули отменой, скрыт: на его месте настоящая строка. Убираем такие призраки,
    // иначе после «удалить → Ctrl+Z → удалить» у задачи было бы два призрака и две строки сразу.
    const present = new Set(todos.map((todo) => todo.id))
    setExiting((current) => {
      const alive = current.filter((row) => !present.has(row.todo.id))
      if (alive.length !== current.length) {
        log.debug('dropped ghosts of restored tasks', { id, dropped: current.length - alive.length })
      }
      return [...alive, { seq, todo: rows[index].todo, index, filter }]
    })
    log.debug('row leave animation started', { id, index })
    const timer = window.setTimeout(() => {
      timersRef.current.delete(timer)
      setExiting((current) => {
        const gone = current.find((row) => row.seq === seq)
        if (!gone) return current
        // Призраки ниже исчезнувшего поднимаются на одну позицию.
        return current
          .filter((row) => row.seq !== seq)
          .map((row) => (row.index > gone.index ? { ...row, index: row.index - 1 } : row))
      })
    }, LEAVE_ANIMATION_MS)
    timersRef.current.add(timer)
  }

  if (rows.length === 0) {
    const text = EMPTY_TEXT[totalCount === 0 ? 'all' : filter]
    return (
      <div className="empty-state">
        <TerminalWindow size={40} weight="duotone" aria-hidden="true" />
        <p className="empty-state__title">
          {text.title}
          <span className="caret" aria-hidden="true" />
        </p>
        <p className="empty-state__hint">{text.hint}</p>
      </div>
    )
  }

  const titleOf = (id: UniqueIdentifier) => todos.find((todo) => todo.id === id)?.title ?? 'задача'
  const positionOf = (id: UniqueIdentifier) => todos.findIndex((todo) => todo.id === id) + 1

  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `Задача «${titleOf(active.id)}» взята. Позиция ${positionOf(active.id)} из ${todos.length}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `Задача «${titleOf(active.id)}» над позицией ${positionOf(over.id)} из ${todos.length}.`
        : `Задача «${titleOf(active.id)}» вне списка.`,
    onDragEnd: ({ active, over }) =>
      over
        ? `Задача «${titleOf(active.id)}» перемещена на позицию ${positionOf(over.id)}.`
        : `Задача «${titleOf(active.id)}» отпущена.`,
    onDragCancel: ({ active }) => `Перемещение отменено. Задача «${titleOf(active.id)}» осталась на месте.`,
  }

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) onReorder(String(active.id), String(over.id))
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={DRAG_MODIFIERS}
      onDragEnd={handleDragEnd}
      accessibility={{ announcements, screenReaderInstructions }}
    >
      <SortableContext items={rows.map((row) => row.todo.id)} strategy={verticalListSortingStrategy}>
        <ul className="todo-list" aria-label="Задачи">
          {rows.map(({ todo, leaving }, index) => (
            <TodoItem
              key={todo.id}
              todo={todo}
              position={index + 1}
              leaving={leaving}
              onToggle={onToggle}
              onEdit={onEdit}
              onRemove={handleRemove}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}
