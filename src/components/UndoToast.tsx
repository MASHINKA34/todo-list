import { useEffect, useRef, useState, type CSSProperties, type FocusEvent } from 'react'
import { ArrowCounterClockwise, X } from '@phosphor-icons/react'

interface UndoToastProps {
  message: string
  onUndo: () => void
  /** Время вышло или уведомление закрыли: удаление остаётся. */
  onDismiss: (reason: 'timeout' | 'closed') => void
  durationMs?: number
}

export const UNDO_DURATION_MS = 5000

function isTextField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'
}

/**
 * Плашка «Задача удалена - Вернуть». Таймер на паузе, пока на плашку навели мышь или фокус:
 * так её успевают прочитать и нажать (WCAG 2.2.1).
 */
export function UndoToast({ message, onUndo, onDismiss, durationMs = UNDO_DURATION_MS }: UndoToastProps) {
  // Мышь и фокус учитываются отдельно: увели мышь, а фокус остался на кнопке - таймер всё ещё стоит.
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const paused = hovered || focused
  const remainingRef = useRef(durationMs)
  const callbacksRef = useRef({ onUndo, onDismiss })

  useEffect(() => {
    callbacksRef.current = { onUndo, onDismiss }
  })

  useEffect(() => {
    if (paused) return
    const startedAt = Date.now()
    const timer = window.setTimeout(() => callbacksRef.current.onDismiss('timeout'), remainingRef.current)
    return () => {
      window.clearTimeout(timer)
      remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedAt))
    }
  }, [paused])

  // Ctrl+Z (Cmd+Z) вне полей ввода тоже возвращает удалённое. KeyZ - чтобы работало и в русской раскладке.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'KeyZ' || !(event.ctrlKey || event.metaKey) || event.shiftKey) return
      if (isTextField(event.target)) return
      event.preventDefault()
      callbacksRef.current.onUndo()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
  }

  return (
    <div
      className={`toast${paused ? ' toast--paused' : ''}`}
      role="status"
      aria-live="polite"
      style={{ '--toast-duration': `${durationMs}ms` } as CSSProperties}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={onBlur}
    >
      <span className="toast__prompt" aria-hidden="true">
        &gt;
      </span>
      <span className="toast__message">{message}</span>
      <button type="button" className="toast__undo" onClick={() => onUndo()}>
        <ArrowCounterClockwise weight="bold" size={16} aria-hidden="true" />
        Вернуть
      </button>
      <button
        type="button"
        className="icon-button toast__close"
        aria-label="Закрыть уведомление"
        onClick={() => onDismiss('closed')}
      >
        <X weight="bold" size={16} aria-hidden="true" />
      </button>
      <span className="toast__timer" aria-hidden="true" />
    </div>
  )
}
