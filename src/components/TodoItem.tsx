import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Check, DotsSixVertical, PencilSimple, Trash } from '@phosphor-icons/react'
import { createLogger } from '../lib/logger'
import { MAX_TITLE_LENGTH, type Todo } from '../features/todos/types'

const log = createLogger('todo-item')

interface TodoItemProps {
  todo: Todo
  /** Номер строки в видимом списке, с 1. */
  position: number
  onToggle: (id: string) => void
  onEdit: (id: string, title: string) => boolean
  onRemove: (id: string) => void
  /** Задача уже удалена из данных, строка только доигрывает анимацию исчезновения. */
  leaving?: boolean
}

/** Длительность анимации исчезновения, мс. Совпадает с item-out в App.css. */
export const LEAVE_ANIMATION_MS = 180

export function TodoItem({ todo, position, onToggle, onEdit, onRemove, leaving = false }: TodoItemProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [draft, setDraft] = useState(todo.title)
  const [justToggled, setJustToggled] = useState(false)
  // Enter и Escape закрывают редактор сами; blur после этого не должен сохранять второй раз.
  const finishedRef = useRef(false)
  // Текст на момент открытия редактора. Если его не меняли, сохранять нечего: иначе можно затереть
  // переименование, которое за это время пришло из другой вкладки.
  const initialTitleRef = useRef(todo.title)
  const restoreFocusRef = useRef(false)
  const editButtonRef = useRef<HTMLButtonElement>(null)

  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: todo.id,
    disabled: isEditing || leaving,
  })

  useEffect(() => {
    if (!isEditing && restoreFocusRef.current) {
      restoreFocusRef.current = false
      editButtonRef.current?.focus()
    }
  }, [isEditing])

  const startEditing = () => {
    if (leaving) return
    finishedRef.current = false
    initialTitleRef.current = todo.title
    setDraft(todo.title)
    setIsEditing(true)
  }

  const finishEditing = (save: boolean, restoreFocus: boolean) => {
    if (finishedRef.current) return
    finishedRef.current = true
    if (save && draft !== initialTitleRef.current) {
      onEdit(todo.id, draft)
    } else if (save) {
      log.debug('editor closed without changes, nothing to save', {
        id: todo.id,
        changedElsewhere: todo.title !== initialTitleRef.current,
      })
    }
    restoreFocusRef.current = restoreFocus
    setIsEditing(false)
  }

  const handleEditKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      finishEditing(true, true)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      finishEditing(false, true)
    }
  }

  const handleToggle = () => {
    setJustToggled(true)
    onToggle(todo.id)
  }

  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
  }

  const className = [
    'todo-item',
    todo.completed ? 'todo-item--completed' : '',
    isEditing ? 'todo-item--editing' : '',
    isDragging ? 'todo-item--dragging' : '',
    leaving ? 'todo-item--leaving' : '',
    justToggled ? 'todo-item--pop' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <li ref={setNodeRef} style={style} className={className} onAnimationEnd={() => setJustToggled(false)}>
      <button
        type="button"
        ref={setActivatorNodeRef}
        className="icon-button todo-item__handle"
        aria-label={`Перетащить задачу «${todo.title}»`}
        title="Перетащить"
        disabled={isEditing || leaving}
        {...attributes}
        {...listeners}
      >
        <DotsSixVertical weight="bold" size={18} aria-hidden="true" />
      </button>

      <span className="todo-item__number" aria-hidden="true">
        {String(position).padStart(2, '0')}
      </span>

      <label className="todo-item__check">
        <input
          type="checkbox"
          className="todo-item__checkbox"
          checked={todo.completed}
          onChange={handleToggle}
          disabled={leaving}
          aria-label={todo.completed ? `Вернуть в работу «${todo.title}»` : `Отметить выполненной «${todo.title}»`}
        />
        <span className="todo-item__box" aria-hidden="true">
          <Check weight="bold" size={13} />
        </span>
      </label>

      {isEditing ? (
        <input
          className="todo-item__edit"
          type="text"
          value={draft}
          maxLength={MAX_TITLE_LENGTH}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleEditKeyDown}
          onBlur={() => finishEditing(true, false)}
          aria-label={`Изменить задачу «${todo.title}»`}
          autoFocus
        />
      ) : (
        <span className="todo-item__title" onDoubleClick={startEditing}>
          <span className="todo-item__text">{todo.title}</span>
        </span>
      )}

      {!isEditing && (
        <div className="todo-item__actions">
          <button
            type="button"
            ref={editButtonRef}
            className="icon-button"
            onClick={startEditing}
            disabled={leaving}
            aria-label={`Редактировать «${todo.title}»`}
            title="Редактировать"
          >
            <PencilSimple weight="bold" size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-button icon-button--danger"
            onClick={() => onRemove(todo.id)}
            disabled={leaving}
            aria-label={`Удалить «${todo.title}»`}
            title="Удалить"
          >
            <Trash weight="bold" size={18} aria-hidden="true" />
          </button>
        </div>
      )}
    </li>
  )
}
