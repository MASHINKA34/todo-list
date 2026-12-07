import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { THEME_STORAGE_KEY } from './features/theme/useTheme'
import { TODOS_STORAGE_KEY, serializeTodos } from './features/todos/storage'
import type { Todo } from './features/todos/types'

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
    expect(screen.getByText(/осталась/i)).toHaveTextContent('Осталась 1 задача')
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

  it('does not overwrite a rename from another tab when the open editor was left unchanged', async () => {
    const { user, addTask } = setup()
    await addTask('Купить чай')
    await user.dblClick(screen.getByText('Купить чай'))
    const editor = screen.getByRole('textbox', { name: /Изменить задачу/ })

    changeInAnotherTab((todos) => todos.map((todo) => ({ ...todo, title: 'Купить кофе' })))
    act(() => editor.blur())

    expect(titles()).toEqual(['Купить кофе'])
    expect(savedTitles()).toEqual(['Купить кофе'])
  })

  it('still saves the edit when the text in the editor was changed', async () => {
    const { user, addTask } = setup()
    await addTask('Купить чай')
    await user.dblClick(screen.getByText('Купить чай'))
    const editor = screen.getByRole('textbox', { name: /Изменить задачу/ })
    await user.type(editor, ' зелёный')

    changeInAnotherTab((todos) => todos.map((todo) => ({ ...todo, title: 'Купить кофе' })))
    act(() => editor.blur())

    expect(titles()).toEqual(['Купить чай зелёный'])
    expect(savedTitles()).toEqual(['Купить чай зелёный'])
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

  it('shows a task added under the "completed" filter by switching to all tasks', async () => {
    const { user, addTask } = setup()
    await addTask('Готовая')
    await user.click(screen.getByRole('checkbox', { name: /«Готовая»/ }))
    await user.click(screen.getByRole('button', { name: 'Выполненные' }))

    await addTask('Новая')
    expect(screen.getByRole('button', { name: 'Все' })).toHaveAttribute('aria-pressed', 'true')
    expect(titles()).toEqual(['Новая', 'Готовая'])

    await user.click(screen.getByRole('button', { name: 'Активные' }))
    await addTask('Ещё одна')
    expect(screen.getByRole('button', { name: 'Активные' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('toggles the theme and remembers the choice', async () => {
    const { user } = setup()
    expect(document.documentElement.dataset.theme).toBe('light')

    await user.click(screen.getByRole('button', { name: 'Включить тёмную тему' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(screen.getByRole('button', { name: 'Включить светлую тему' })).toBeInTheDocument()
  })

  it('numbers the rows and draws the progress bar with text', async () => {
    const { user, addTask } = setup()
    await addTask('Вторая')
    await addTask('Первая')
    expect(items().map((item) => item.querySelector('.todo-item__number')?.textContent)).toEqual(['01', '02'])

    await user.click(screen.getByRole('checkbox', { name: /«Первая»/ }))
    const progress = screen.getByRole('progressbar')
    expect(progress).toHaveAttribute('aria-valuetext', 'Выполнено 1 из 2')
    expect(progress.querySelector('.progress__fill')?.textContent).toBe('█'.repeat(10))
    expect(progress).toHaveTextContent('50%')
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

/** Изменение списка в другой вкладке: запись в localStorage и событие storage, как в браузере. */
function changeInAnotherTab(change: (todos: Todo[]) => Todo[]) {
  const stored = JSON.parse(localStorage.getItem(TODOS_STORAGE_KEY) ?? '{"todos":[]}') as { todos: Todo[] }
  const value = serializeTodos(change(stored.todos))
  localStorage.setItem(TODOS_STORAGE_KEY, value)
  act(() => {
    window.dispatchEvent(
      new StorageEvent('storage', { key: TODOS_STORAGE_KEY, newValue: value, storageArea: localStorage }),
    )
  })
}

// role="status" есть и у живого региона dnd-kit, поэтому плашку ищем по кнопке «Вернуть».
const undoButton = () => screen.queryByRole('button', { name: 'Вернуть' })
const savedTitles = () =>
  (JSON.parse(localStorage.getItem(TODOS_STORAGE_KEY) ?? '{"todos":[]}') as { todos: { title: string }[] }).todos.map(
    (t) => t.title,
  )

describe('App: undo', () => {
  it('brings a deleted task back to its old place and saves it', async () => {
    const { user, addTask } = setup()
    await addTask('Третья')
    await addTask('Вторая')
    await addTask('Первая')

    await user.click(screen.getByRole('button', { name: 'Удалить «Вторая»' }))
    expect(titles()).toEqual(['Первая', 'Третья'])
    expect(screen.getByText('Задача удалена')).toBeInTheDocument()

    await user.click(undoButton()!)
    expect(titles()).toEqual(['Первая', 'Вторая', 'Третья'])
    expect(savedTitles()).toEqual(['Первая', 'Вторая', 'Третья'])
    expect(undoButton()).not.toBeInTheDocument()
  })

  it('brings a task back between its old neighbours even after a new task was added on top', async () => {
    const { user, addTask } = setup()
    for (const title of ['В', 'Б', 'А']) await addTask(title)
    await user.click(screen.getByRole('button', { name: 'Удалить «Б»' }))
    await addTask('Г')
    expect(titles()).toEqual(['Г', 'А', 'В'])

    await user.click(undoButton()!)
    expect(titles()).toEqual(['Г', 'А', 'Б', 'В'])
    expect(savedTitles()).toEqual(['Г', 'А', 'Б', 'В'])
  })

  it('after clearing several completed tasks and adding a new one, undo restores them below it, also after reload', async () => {
    const { user, addTask, unmount } = setup()
    for (const title of ['В', 'Б', 'А']) await addTask(title)
    await user.click(screen.getByRole('checkbox', { name: /«А»/ }))
    await user.click(screen.getByRole('checkbox', { name: /«Б»/ }))
    await user.click(screen.getByRole('button', { name: 'Очистить выполненные' }))
    await addTask('Г')
    expect(titles()).toEqual(['Г', 'В'])

    await user.click(undoButton()!)
    expect(titles()).toEqual(['Г', 'А', 'Б', 'В'])

    unmount()
    render(<App />)
    expect(titles()).toEqual(['Г', 'А', 'Б', 'В'])
  })

  it('says "Удалена 1 задача" when one completed task is cleared', async () => {
    const { user, addTask } = setup()
    await addTask('Одна')
    await user.click(screen.getByRole('checkbox', { name: /«Одна»/ }))
    await user.click(screen.getByRole('button', { name: 'Очистить выполненные' }))
    expect(screen.getByText('Удалена 1 задача')).toBeInTheDocument()
  })

  it('brings back every cleared task with its checkmark', async () => {
    const { user, addTask } = setup()
    for (const title of ['Г', 'В', 'Б', 'А']) await addTask(title)
    await user.click(screen.getByRole('checkbox', { name: /«А»/ }))
    await user.click(screen.getByRole('checkbox', { name: /«В»/ }))

    await user.click(screen.getByRole('button', { name: 'Очистить выполненные' }))
    expect(titles()).toEqual(['Б', 'Г'])
    expect(screen.getByText('Удалено 2 задачи')).toBeInTheDocument()

    await user.click(undoButton()!)
    expect(titles()).toEqual(['А', 'Б', 'В', 'Г'])
    expect(screen.getByRole('checkbox', { name: /«А»/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /«В»/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /«Б»/ })).not.toBeChecked()
  })

  it('restores with Ctrl+Z, but leaves Ctrl+Z to the text field while typing', async () => {
    const { user, input, addTask } = setup()
    await addTask('Одна')
    await user.click(screen.getByRole('button', { name: 'Удалить «Одна»' }))
    expect(screen.getByText('Задач пока нет')).toBeInTheDocument()

    await user.click(input)
    await user.keyboard('{Control>}z{/Control}')
    expect(screen.getByText('Задач пока нет')).toBeInTheDocument()

    act(() => input.blur())
    await user.keyboard('{Control>}z{/Control}')
    expect(titles()).toEqual(['Одна'])
    expect(undoButton()).not.toBeInTheDocument()
  })

  it('keeps the task deleted when the notice is closed', async () => {
    const { user, addTask } = setup()
    await addTask('Удалить навсегда')
    await user.click(screen.getByRole('button', { name: 'Удалить «Удалить навсегда»' }))
    await user.click(screen.getByRole('button', { name: 'Закрыть уведомление' }))

    expect(undoButton()).not.toBeInTheDocument()
    expect(screen.getByText('Задач пока нет')).toBeInTheDocument()
    expect(savedTitles()).toEqual([])
  })

  it('a new deletion replaces the notice: undo brings back only the last task', async () => {
    const { user, addTask } = setup()
    await addTask('A')
    await addTask('B')
    await user.click(screen.getByRole('button', { name: 'Удалить «A»' }))
    await user.click(screen.getByRole('button', { name: 'Удалить «B»' }))

    expect(screen.getAllByRole('button', { name: 'Вернуть' })).toHaveLength(1)
    await user.click(undoButton()!)
    expect(titles()).toEqual(['B'])
  })
})
