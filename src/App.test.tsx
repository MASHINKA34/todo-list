import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { THEME_STORAGE_KEY } from './features/theme/useTheme'
import { TODOS_STORAGE_KEY, serializeTodos } from './features/todos/storage'

function setup() {
  const user = userEvent.setup()
  const utils = render(<App />)
  const input = screen.getByRole('textbox', { name: 'Новая задача' })
  const addTask = async (title: string) => {
    await user.clear(input)
    await user.type(input, `${title}{Enter}`)
  }
  return { user, input, addTask, ...utils }
}

const items = () => within(screen.getByRole('list', { name: 'Задачи' })).getAllByRole('listitem')
const titles = () => items().map((item) => item.querySelector('.todo-item__title')?.textContent)

describe('App', () => {
  it('shows an empty state on first visit', () => {
    setup()
    expect(screen.getByText('Задач пока нет')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Задачи' })).not.toBeInTheDocument()
  })

  it('creates tasks with Enter and with the button, newest first', async () => {
    const { user, input, addTask } = setup()
    await addTask('Купить молоко')
    await user.type(input, 'Позвонить маме')
    await user.click(screen.getByRole('button', { name: /добавить/i }))

    expect(titles()).toEqual(['Позвонить маме', 'Купить молоко'])
    expect(input).toHaveValue('')
    expect(screen.getByText(/осталось/i)).toHaveTextContent('Осталось 2 задачи')
  })

  it('does not create an empty task and shows a hint', async () => {
    const { user, input } = setup()
    await user.type(input, '    {Enter}')

    expect(screen.getByRole('alert')).toHaveTextContent('Введите текст задачи')
    expect(screen.getByText('Задач пока нет')).toBeInTheDocument()

    await user.type(input, 'а')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('marks a task as done and back', async () => {
    const { user, addTask } = setup()
    await addTask('Сделать тестовое')
    const checkbox = screen.getByRole('checkbox', { name: 'Отметить выполненной «Сделать тестовое»' })

    await user.click(checkbox)
    expect(checkbox).toBeChecked()
    expect(items()[0]).toHaveClass('todo-item--completed')
    expect(screen.getByText(/осталось/i)).toHaveTextContent('Осталось 0 задач')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')

    await user.click(checkbox)
    expect(checkbox).not.toBeChecked()
  })

  it('deletes a task', async () => {
    const { user, addTask } = setup()
    await addTask('Первая')
    await addTask('Вторая')

    await user.click(screen.getByRole('button', { name: 'Удалить «Первая»' }))
    expect(titles()).toEqual(['Вторая'])
  })

  it('keeps tasks after a page reload', async () => {
    const { user, addTask, unmount } = setup()
    await addTask('Не забыть')
    await addTask('Сделано')
    await user.click(screen.getByRole('checkbox', { name: /«Сделано»/ }))
    unmount()

    render(<App />)
    expect(titles()).toEqual(['Сделано', 'Не забыть'])
    expect(screen.getByRole('checkbox', { name: /«Сделано»/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /«Не забыть»/ })).not.toBeChecked()
  })

  it('loads tasks saved earlier and survives corrupt storage', () => {
    localStorage.setItem(TODOS_STORAGE_KEY, '{oops')
    const first = render(<App />)
    expect(screen.getByText('Задач пока нет')).toBeInTheDocument()
    first.unmount()

    localStorage.setItem(
      TODOS_STORAGE_KEY,
      serializeTodos([{ id: 'x', title: 'Из прошлого раза', completed: false, createdAt: 1 }]),
    )
    render(<App />)
    expect(titles()).toEqual(['Из прошлого раза'])
  })

  it('edits a task on double click: Enter saves, Escape cancels, empty keeps the old title', async () => {
    const { user, addTask } = setup()
    await addTask('Старый текст')

    await user.dblClick(screen.getByText('Старый текст'))
    const editor = screen.getByRole('textbox', { name: 'Изменить задачу «Старый текст»' })
    expect(editor).toHaveFocus()
    await user.clear(editor)
    await user.type(editor, 'Новый текст{Enter}')
    expect(titles()).toEqual(['Новый текст'])

    await user.click(screen.getByRole('button', { name: 'Редактировать «Новый текст»' }))
    await user.type(screen.getByRole('textbox', { name: /Изменить задачу/ }), ' черновик{Escape}')
    expect(titles()).toEqual(['Новый текст'])

    await user.click(screen.getByRole('button', { name: 'Редактировать «Новый текст»' }))
    await user.clear(screen.getByRole('textbox', { name: /Изменить задачу/ }))
    await user.keyboard('{Enter}')
    expect(titles()).toEqual(['Новый текст'])
  })

  it('filters tasks and clears completed ones', async () => {
    const { user, addTask } = setup()
    await addTask('Активная')
    await addTask('Готовая')
    await user.click(screen.getByRole('checkbox', { name: /«Готовая»/ }))

    await user.click(screen.getByRole('button', { name: 'Активные' }))
    expect(titles()).toEqual(['Активная'])
    expect(screen.getByRole('button', { name: 'Активные' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: 'Выполненные' }))
    expect(titles()).toEqual(['Готовая'])

    await user.click(screen.getByRole('button', { name: 'Очистить выполненные' }))
    expect(screen.getByText('Выполненных задач нет')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Все' }))
    expect(titles()).toEqual(['Активная'])
    expect(screen.getByRole('button', { name: 'Очистить выполненные' })).toBeDisabled()
  })

  it('toggles the theme and remembers the choice', async () => {
    const { user } = setup()
    expect(document.documentElement.dataset.theme).toBe('light')

    await user.click(screen.getByRole('button', { name: 'Включить тёмную тему' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(screen.getByRole('button', { name: 'Включить светлую тему' })).toBeInTheDocument()
  })

  it('warns the user when saving fails', async () => {
    const { addTask } = setup()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    })
    await addTask('Не влезет')
    expect(screen.getByRole('alert')).toHaveTextContent('Не удалось сохранить изменения')
  })
})
