const rules = new Intl.PluralRules('ru-RU')

/** Русские формы слова: `pluralize(5, ['задача', 'задачи', 'задач'])` -> «задач». */
export function pluralize(count: number, [one, few, many]: readonly [string, string, string]): string {
  switch (rules.select(count)) {
    case 'one':
      return one
    case 'few':
      return few
    case 'many':
      return many
    default:
      return few
  }
}
