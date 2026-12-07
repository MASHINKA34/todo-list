import { expect, test, type Locator } from '@playwright/test'

// Самый узкий распространённый экран. Без анимаций и конфетти: проверяем только вёрстку.
test.use({ viewport: { width: 320, height: 700 }, reducedMotion: 'reduce' })

async function box(locator: Locator) {
  const rect = await locator.boundingBox()
  if (!rect) throw new Error(`no bounding box for ${locator}`)
  return rect
}

test('на 320 px фильтры целиком внутри карточки и нет горизонтальной прокрутки', async ({ page }) => {
  await page.goto('/')
  const input = page.getByPlaceholder('Что нужно сделать?')
  const tabs = page.getByRole('group', { name: 'Показать задачи' })
  const completedTab = tabs.getByRole('button', { name: 'Выполненные' })

  await test.step('добавить задачу и отметить её выполненной', async () => {
    await input.fill('Купить молоко')
    await input.press('Enter')
    await page.getByRole('checkbox', { name: 'Отметить выполненной «Купить молоко»' }).check()
    await expect(page.getByRole('checkbox', { name: 'Вернуть в работу «Купить молоко»' })).toBeChecked()
  })

  await test.step('выбрать фильтр «Выполненные»', async () => {
    await completedTab.click()
    await expect(completedTab).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('checkbox', { name: 'Вернуть в работу «Купить молоко»' })).toBeVisible()
  })

  await test.step('все три кнопки фильтров целиком внутри карточки', async () => {
    const card = await box(page.locator('.card'))
    await expect(tabs.getByRole('button')).toHaveCount(3)
    // Мягкие проверки: при поломке в отчёте видны все вылезающие кнопки, а не только первая.
    for (const name of ['Все', 'Активные', 'Выполненные']) {
      const rect = await box(tabs.getByRole('button', { name }))
      const where = `кнопка «${name}» ${JSON.stringify(rect)}, карточка ${JSON.stringify(card)}`
      expect.soft(rect.x, `левый край: ${where}`).toBeGreaterThanOrEqual(card.x)
      expect.soft(rect.x + rect.width, `правый край: ${where}`).toBeLessThanOrEqual(card.x + card.width)
      expect.soft(rect.y, `верхний край: ${where}`).toBeGreaterThanOrEqual(card.y)
      expect.soft(rect.y + rect.height, `нижний край: ${where}`).toBeLessThanOrEqual(card.y + card.height)
    }
  })

  await test.step('у страницы нет горизонтальной прокрутки', async () => {
    const sizes = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }))
    const message = `ширина содержимого ${sizes.scrollWidth} > ширины окна ${sizes.clientWidth}`
    expect.soft(sizes.scrollWidth, message).toBeLessThanOrEqual(sizes.clientWidth)
  })
})

test('скринридер слышит названия фильтров без декоративных скобок', async ({ page }) => {
  await page.goto('/')
  const input = page.getByPlaceholder('Что нужно сделать?')
  await input.fill('Купить молоко')
  await input.press('Enter')

  // Скобки вокруг выбранного фильтра рисует CSS (::before/::after). В имя кнопки они попадать не должны.
  const buttons = page.getByRole('group', { name: 'Показать задачи' }).getByRole('button')
  await expect(buttons).toHaveCount(3)
  const names = ['Все', 'Активные', 'Выполненные']
  for (const [index, name] of names.entries()) {
    await expect.soft(buttons.nth(index)).toHaveAccessibleName(name, { ignoreCase: true })
  }
})
