import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import confetti from 'canvas-confetti'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { LEAVE_ANIMATION_MS } from './components/TodoItem'
import { TODOS_STORAGE_KEY } from './features/todos/storage'
import { REDUCED_MOTION, mockMatchMedia } from './test/matchMedia'

// Настоящему конфетти нужен canvas, которого нет в jsdom; проверяем только, когда и с чем его зовут.
vi.mock('canvas-confetti', () => ({ default: vi.fn(() => Promise.resolve(null)) }))

const confettiMock = vi.mocked(confetti)
const titles = () =>
  within(screen.getByRole('list', { name: 'Задачи' }))
    .getAllByRole('listitem')
    .map((item) => item.querySelector('.todo-item__title')?.textContent)
const settle = () => new Promise((resolve) => setTimeout(resolve, 50))
const savedTitles = () =>
  (JSON.parse(localStorage.getItem(TODOS_STORAGE_KEY) ?? '{"todos":[]}') as { todos: { title: string }[] }).todos.map(
    (t) => t.title,
  )

async function setup() {
  const user = userEvent.setup()
  render(<App />)
  const input = screen.getByRole('textbox', { name: 'Новая задача' })
  for (const title of ['Вторая', 'Первая']) await user.type(input, `${title}{Enter}`)
  return { user }
}

describe('App with animations on', () => {
  it('fires confetti only when the last active task is done', async () => {
    mockMatchMedia([])
    const { user } = await setup()

    await user.click(screen.getByRole('checkbox', { name: /«Первая»/ }))
    await settle()
    expect(confettiMock).not.toHaveBeenCalled()

    await user.click(screen.getByRole('checkbox', { name: /«Вторая»/ }))
    await waitFor(() => expect(confettiMock).toHaveBeenCalledTimes(2))
    expect(confettiMock.mock.calls[0][0]).toMatchObject({ angle: 60, colors: expect.arrayContaining(['#3d7a00']) })

    // Снять отметку - не праздник.
    await user.click(screen.getByRole('checkbox', { name: /«Вторая»/ }))
    await settle()
    expect(confettiMock).toHaveBeenCalledTimes(2)
  })

  it('does not fire confetti when the user asked for reduced motion', async () => {
    mockMatchMedia([REDUCED_MOTION])
    const { user } = await setup()
    await user.click(screen.getByRole('checkbox', { name: /«Первая»/ }))
    await user.click(screen.getByRole('checkbox', { name: /«Вторая»/ }))
    await settle()
    expect(confettiMock).not.toHaveBeenCalled()
  })

  it('saves a deletion at once and only then plays the leave animation', async () => {
    mockMatchMedia([])
    await setup()
    const button = screen.getByRole('button', { name: 'Удалить «Первая»' })
    const row = button.closest('li')

    fireEvent.click(button)
    // Данные и хранилище уже без задачи: обновление страницы во время анимации её не вернёт.
    expect(savedTitles()).toEqual(['Вторая'])
    expect(row).toHaveClass('todo-item--leaving')
    expect(button).toBeDisabled()
    expect(screen.getAllByRole('button', { name: 'Вернуть' })).toHaveLength(1)

    fireEvent.click(button)
    expect(screen.getAllByRole('button', { name: 'Вернуть' })).toHaveLength(1)
    await waitFor(() => expect(titles()).toEqual(['Вторая']), { timeout: LEAVE_ANIMATION_MS * 5 })
  })

  it('undo during the leave animation brings the row back without duplicates', async () => {
    mockMatchMedia([])
    await setup()
    fireEvent.click(screen.getByRole('button', { name: 'Удалить «Первая»' }))
    fireEvent.click(screen.getByRole('button', { name: 'Вернуть' }))

    expect(titles()).toEqual(['Первая', 'Вторая'])
    expect(document.querySelectorAll('.todo-item--leaving')).toHaveLength(0)
    await settle()
    await new Promise((resolve) => setTimeout(resolve, LEAVE_ANIMATION_MS))
    expect(titles()).toEqual(['Первая', 'Вторая'])
  })

  it('delete, Ctrl+Z and delete again within the animation show at most one row of the task', async () => {
    mockMatchMedia([])
    await setup()
    const rowsOf = (title: string) => screen.queryAllByText(title, { selector: '.todo-item__text' }).length

    fireEvent.click(screen.getByRole('button', { name: 'Удалить «Первая»' }))
    fireEvent.keyDown(window, { code: 'KeyZ', key: 'z', ctrlKey: true })
    expect(rowsOf('Первая')).toBe(1)

    fireEvent.click(screen.getByRole('button', { name: 'Удалить «Первая»' }))
    expect(rowsOf('Первая')).toBe(1)
    expect(document.querySelectorAll('.todo-item--leaving')).toHaveLength(1)
    expect(savedTitles()).toEqual(['Вторая'])

    await waitFor(() => expect(rowsOf('Первая')).toBe(0), { timeout: LEAVE_ANIMATION_MS * 5 })
    expect(titles()).toEqual(['Вторая'])
  })

  it('animates two quick deletions in place and then shows the empty state', async () => {
    mockMatchMedia([])
    await setup()
    fireEvent.click(screen.getByRole('button', { name: 'Удалить «Первая»' }))
    fireEvent.click(screen.getByRole('button', { name: 'Удалить «Вторая»' }))

    expect(titles()).toEqual(['Первая', 'Вторая'])
    expect(document.querySelectorAll('.todo-item--leaving')).toHaveLength(2)
    expect(savedTitles()).toEqual([])
    await waitFor(() => expect(screen.getByText('Задач пока нет')).toBeInTheDocument(), {
      timeout: LEAVE_ANIMATION_MS * 5,
    })
  })
})
