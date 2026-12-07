import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { MAX_TITLE_LENGTH, type Todo } from '../features/todos/types'
import { CheckIcon, GripIcon, PencilIcon, TrashIcon } from './Icons'

interface TodoItemProps {
  todo: Todo
  onToggle: (id: string) => void
  onEdit: (id: string, title: string) => boolean
  onRemove: (id: string) => void
}

export function TodoItem({ todo, onToggle, onEdit, onRemove }: TodoItemProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [draft, setDraft] = useState(todo.title)
  // Enter и Escape закрывают редактор сами; blur после этого не должен сохранять второй раз.
  const finishedRef = useRef(false)
  const restoreFocusRef = useRef(false)
  const editButtonRef = useRef<HTMLButtonElement>(null)

  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: todo.id,
    disabled: isEditing,
  })

  useEffect(() => {
    if (!isEditing && restoreFocusRef.current) {
      restoreFocusRef.current = false
      editButtonRef.current?.focus()
    }
  }, [isEditing])

  const startEditing = () => {
    finishedRef.current = false
    setDraft(todo.title)
    setIsEditing(true)
  }

  const finishEditing = (save: boolean, restoreFocus: boolean) => {
    if (finishedRef.current) return
    finishedRef.current = true
    if (save) onEdit(todo.id, draft)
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

  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
  }

  const className = [
    'todo-item',
    todo.completed ? 'todo-item--completed' : '',
    isEditing ? 'todo-item--editing' : '',
    isDragging ? 'todo-item--dragging' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <li ref={setNodeRef} style={style} className={className}>
      <button
        type="button"
        ref={setActivatorNodeRef}
        className="icon-button todo-item__handle"
        aria-label={`Перетащить задачу «${todo.title}»`}
        title="Перетащить"
        disabled={isEditing}
        {...attributes}
        {...listeners}
      >
        <GripIcon />
      </button>

      <label className="todo-item__check">
        <input
          type="checkbox"
          className="todo-item__checkbox"
          checked={todo.completed}
          onChange={() => onToggle(todo.id)}
          aria-label={todo.completed ? `Вернуть в работу «${todo.title}»` : `Отметить выполненной «${todo.title}»`}
        />
        <span className="todo-item__checkmark" aria-hidden="true">
          <CheckIcon width={14} height={14} strokeWidth={3} />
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
          {todo.title}
        </span>
      )}

      {!isEditing && (
        <div className="todo-item__actions">
          <button
            type="button"
            ref={editButtonRef}
            className="icon-button"
            onClick={startEditing}
            aria-label={`Редактировать «${todo.title}»`}
            title="Редактировать"
          >
            <PencilIcon />
          </button>
          <button
            type="button"
            className="icon-button icon-button--danger"
            onClick={() => onRemove(todo.id)}
            aria-label={`Удалить «${todo.title}»`}
            title="Удалить"
          >
            <TrashIcon />
          </button>
        </div>
      )}
    </li>
  )
}
