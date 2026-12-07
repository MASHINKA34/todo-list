import { vi } from 'vitest'

/**
 * В jsdom нет matchMedia. Без него приложение считает, что анимации выключены и мыши нет.
 * Подменяет matchMedia: true вернут только перечисленные запросы. Снимается vi.unstubAllGlobals() в setup.ts.
 */
export function mockMatchMedia(matching: string[]) {
  const matchMedia = vi.fn((query: string) => ({
    matches: matching.includes(query),
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }))
  vi.stubGlobal('matchMedia', matchMedia)
  return matchMedia
}

export const FINE_POINTER = '(hover: hover) and (pointer: fine)'
export const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
