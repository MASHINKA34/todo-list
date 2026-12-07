import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { UNDO_DURATION_MS, UndoToast } from './UndoToast'

function renderToast() {
  const onUndo = vi.fn()
  const onDismiss = vi.fn()
  const { unmount } = render(
    <>
      <input aria-label="Поле" />
      <UndoToast message="Задача удалена" onUndo={onUndo} onDismiss={onDismiss} />
    </>,
  )
  const toast = screen.getByText('Задача удалена').closest('.toast') as HTMLElement
  return { onUndo, onDismiss, toast, unmount }
}

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms))

describe('UndoToast', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('closes itself when the time is up', () => {
    const { onDismiss } = renderToast()
    advance(UNDO_DURATION_MS - 1)
    expect(onDismiss).not.toHaveBeenCalled()
    advance(1)
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith('timeout')
  })

  it('pauses the timer while the mouse is over it and continues from where it stopped', () => {
    const { onDismiss, toast } = renderToast()
    advance(4000)
    fireEvent.mouseEnter(toast)
    expect(toast).toHaveClass('toast--paused')
    advance(60_000)
    expect(onDismiss).not.toHaveBeenCalled()

    fireEvent.mouseLeave(toast)
    advance(999)
    expect(onDismiss).not.toHaveBeenCalled()
    advance(1)
    expect(onDismiss).toHaveBeenCalledWith('timeout')
  })

  it('pauses the timer while a button inside has keyboard focus', () => {
    const { onDismiss } = renderToast()
    act(() => screen.getByRole('button', { name: 'Вернуть' }).focus())
    advance(UNDO_DURATION_MS * 3)
    expect(onDismiss).not.toHaveBeenCalled()

    act(() => screen.getByRole('textbox', { name: 'Поле' }).focus())
    advance(UNDO_DURATION_MS)
    expect(onDismiss).toHaveBeenCalledWith('timeout')
  })

  it('keeps the pause while the keyboard focus stays inside after the mouse leaves', () => {
    const { onDismiss, toast } = renderToast()
    fireEvent.mouseEnter(toast)
    act(() => screen.getByRole('button', { name: 'Вернуть' }).focus())
    fireEvent.mouseLeave(toast)
    expect(toast).toHaveClass('toast--paused')
    advance(UNDO_DURATION_MS * 3)
    expect(onDismiss).not.toHaveBeenCalled()

    // И наоборот: фокус ушёл, а мышь ещё над плашкой - тоже пауза.
    fireEvent.mouseEnter(toast)
    act(() => screen.getByRole('textbox', { name: 'Поле' }).focus())
    advance(UNDO_DURATION_MS * 3)
    expect(onDismiss).not.toHaveBeenCalled()

    fireEvent.mouseLeave(toast)
    advance(UNDO_DURATION_MS)
    expect(onDismiss).toHaveBeenCalledWith('timeout')
  })

  it('undoes on the button, on Ctrl+Z and on Cmd+Z, but not on Ctrl+Shift+Z or inside a text field', () => {
    const { onUndo } = renderToast()
    fireEvent.click(screen.getByRole('button', { name: 'Вернуть' }))
    fireEvent.keyDown(window, { code: 'KeyZ', key: 'z', ctrlKey: true })
    // KeyZ - физическая клавиша: в русской раскладке key будет «я».
    fireEvent.keyDown(window, { code: 'KeyZ', key: 'я', metaKey: true })
    expect(onUndo).toHaveBeenCalledTimes(3)

    fireEvent.keyDown(window, { code: 'KeyZ', key: 'Z', ctrlKey: true, shiftKey: true })
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Поле' }), { code: 'KeyZ', key: 'z', ctrlKey: true })
    fireEvent.keyDown(window, { code: 'KeyZ', key: 'z' })
    expect(onUndo).toHaveBeenCalledTimes(3)
  })

  it('closes on the close button and stops listening to Ctrl+Z after unmount', () => {
    const { onDismiss, onUndo, unmount } = renderToast()
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть уведомление' }))
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith('closed')

    unmount()
    fireEvent.keyDown(window, { code: 'KeyZ', key: 'z', ctrlKey: true })
    advance(UNDO_DURATION_MS * 2)
    expect(onUndo).not.toHaveBeenCalled()
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })
})
