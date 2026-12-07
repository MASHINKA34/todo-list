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
import type { Filter, Todo } from '../features/todos/types'
import { TodoItem } from './TodoItem'

interface TodoListProps {
  todos: Todo[]
  filter: Filter
  totalCount: number
  onToggle: (id: string) => void
  onEdit: (id: string, title: string) => boolean
  onRemove: (id: string) => void
  onReorder: (activeId: string, overId: string) => void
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

  if (todos.length === 0) {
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
      <SortableContext items={todos.map((todo) => todo.id)} strategy={verticalListSortingStrategy}>
        <ul className="todo-list" aria-label="Задачи">
          {todos.map((todo, index) => (
            <TodoItem
              key={todo.id}
              todo={todo}
              position={index + 1}
              onToggle={onToggle}
              onEdit={onEdit}
              onRemove={onRemove}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}
