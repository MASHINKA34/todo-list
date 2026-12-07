/**
 * Пользователь попросил систему уменьшить движение - анимации и эффекты отключаем.
 * Без matchMedia (очень старый браузер, тестовое окружение) тоже считаем, что анимации не нужны.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Мышь или тачпад: есть наведение и точный указатель. На телефонах подсветка за курсором не нужна. */
export function hasFinePointer(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches
}
