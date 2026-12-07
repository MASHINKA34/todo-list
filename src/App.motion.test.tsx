import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import confetti from 'canvas-confetti'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { LEAVE_ANIMATION_MS } from './components/TodoItem'
import { REDUCED_MOTION, mockMatchMedia } from './test/matchMedia'

// Настоящему конфетти нужен canvas, которого нет в jsdom; проверяем только, когда и с чем его зовут.
vi.mock('canvas-confetti', () => ({ default: vi.fn(() => Promise.resolve(null)) }))

const confettiMock = vi.mocked(confetti)
const titles = () =>
  within(screen.getByRole('list', { name: 'Задачи' }))
    .getAllByRole('listitem')
    .map((item) => item.querySelector('.todo-item__title')?.textContent)
const settle = () => new Promise((resolve) => setTimeout(resolve, 50))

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

  it('plays the leave animation before deleting and ignores a second click meanwhile', async () => {
    mockMatchMedia([])
    await setup()
    const button = screen.getByRole('button', { name: 'Удалить «Первая»' })
    const row = button.closest('li')

    fireEvent.click(button)
    fireEvent.click(button)
    expect(row).toHaveClass('todo-item--leaving')
    expect(button).toBeDisabled()
    expect(titles()).toEqual(['Первая', 'Вторая'])

    await waitFor(() => expect(titles()).toEqual(['Вторая']), { timeout: LEAVE_ANIMATION_MS * 5 })
    expect(screen.getAllByRole('button', { name: 'Вернуть' })).toHaveLength(1)
  })
})
