import type { Theme } from '../features/theme/useTheme'
import { createLogger, serializeError } from './logger'
import { prefersReducedMotion } from './motion'

const log = createLogger('celebrate')

const COLORS: Record<Theme, string[]> = {
  dark: ['#c6ff3d', '#e4e7dc', '#5ef2ff', '#ff5dd8'],
  light: ['#3d7a00', '#141612', '#9fe02a', '#0a8fa3'],
}

/** Залп конфетти, когда выполнены все задачи. Библиотека грузится только в этот момент. */
export async function celebrate(theme: Theme): Promise<void> {
  if (prefersReducedMotion()) {
    log.debug('confetti skipped: reduced motion requested')
    return
  }
  const startedAt = performance.now()
  try {
    const { default: confetti } = await import('canvas-confetti')
    const base = {
      particleCount: 70,
      spread: 70,
      startVelocity: 45,
      ticks: 200,
      scalar: 0.9,
      shapes: ['square' as const],
      colors: COLORS[theme],
      disableForReducedMotion: true,
    }
    await Promise.all([
      confetti({ ...base, angle: 60, origin: { x: 0, y: 0.8 } }),
      confetti({ ...base, angle: 120, origin: { x: 1, y: 0.8 } }),
    ])
    log.info('confetti finished: all tasks completed', { theme, ms: Math.round(performance.now() - startedAt) })
  } catch (error) {
    log.error('confetti failed', { theme, error: serializeError(error) })
  }
}
