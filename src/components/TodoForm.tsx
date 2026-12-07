import { useId, useState, type FormEvent } from 'react'
import { MAX_TITLE_LENGTH } from '../features/todos/types'
import { ArrowElbowDownLeft } from '@phosphor-icons/react'

interface TodoFormProps {
  /** Возвращает false, если задачу не приняли (пустой текст). */
  onAdd: (title: string) => boolean
}

const COUNTER_THRESHOLD = MAX_TITLE_LENGTH - 40

export function TodoForm({ onAdd }: TodoFormProps) {
  const [title, setTitle] = useState('')
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()
  const errorId = `${inputId}-error`
  const counterId = `${inputId}-counter`

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (onAdd(title)) {
      setTitle('')
      setError(null)
    } else {
      setError('Введите текст задачи')
    }
  }

  const showCounter = title.length >= COUNTER_THRESHOLD
  const describedBy = [error ? errorId : null, showCounter ? counterId : null].filter(Boolean).join(' ') || undefined

  return (
    <form className="todo-form" onSubmit={handleSubmit} noValidate>
      <label htmlFor={inputId} className="visually-hidden">
        Новая задача
      </label>
      <div className="todo-form__row">
        <div className="todo-form__field">
          <span className="todo-form__prompt" aria-hidden="true">
            $
          </span>
          <input
            id={inputId}
            className="todo-form__input"
            type="text"
            placeholder="Что нужно сделать?"
            autoComplete="off"
            enterKeyHint="done"
            maxLength={MAX_TITLE_LENGTH}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value)
              if (error) setError(null)
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            autoFocus
          />
        </div>
        <button type="submit" className="button button--primary todo-form__submit" aria-label="Добавить задачу">
          <span className="todo-form__submit-text" aria-hidden="true">
            Добавить
          </span>
          <ArrowElbowDownLeft weight="bold" size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="todo-form__hints">
        {error && (
          <p id={errorId} className="todo-form__error" role="alert">
            {error}
          </p>
        )}
        {showCounter && (
          <p id={counterId} className="todo-form__counter" aria-live="polite">
            {title.length}/{MAX_TITLE_LENGTH}
          </p>
        )}
      </div>
    </form>
  )
}
