import { useEffect } from 'react'
import { createLogger } from '../lib/logger'
import { hasFinePointer, prefersReducedMotion } from '../lib/motion'

const log = createLogger('spotlight')

/**
 * Фон с точечной сеткой. Под курсором сетка подсвечивается акцентным цветом.
 * Координаты курсора пишутся в CSS-переменные --mx/--my на <html>, остальное делает CSS.
 */
export function CursorSpotlight() {
  useEffect(() => {
    const root = document.documentElement
    if (!hasFinePointer()) {
      log.info('cursor spotlight disabled: no mouse (touch device)')
      return
    }
    if (prefersReducedMotion()) {
      log.info('cursor spotlight disabled: reduced motion requested')
      return
    }

    let frame = 0
    let x = 0
    let y = 0
    const apply = () => {
      frame = 0
      root.style.setProperty('--mx', `${x}px`)
      root.style.setProperty('--my', `${y}px`)
      root.dataset.spotlight = 'on'
    }
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return
      x = event.clientX
      y = event.clientY
      if (!frame) frame = requestAnimationFrame(apply)
    }
    const onLeave = (event: MouseEvent) => {
      if (event.relatedTarget === null) root.dataset.spotlight = 'off'
    }
    const onBlur = () => {
      root.dataset.spotlight = 'off'
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('mouseout', onLeave)
    window.addEventListener('blur', onBlur)
    log.info('cursor spotlight enabled')
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('mouseout', onLeave)
      window.removeEventListener('blur', onBlur)
      delete root.dataset.spotlight
      log.debug('cursor spotlight stopped')
    }
  }, [])

  return (
    <div className="backdrop" aria-hidden="true">
      <div className="backdrop__grid" />
      <div className="backdrop__grid backdrop__grid--lit" />
      <div className="backdrop__glow" />
    </div>
  )
}
