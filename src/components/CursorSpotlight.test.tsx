import { render, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FINE_POINTER, REDUCED_MOTION, mockMatchMedia } from '../test/matchMedia'
import { CursorSpotlight } from './CursorSpotlight'

const root = document.documentElement
const move = (x: number, y: number, pointerType = 'mouse') =>
  window.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerType }))
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))

describe('CursorSpotlight', () => {
  it('follows the mouse through CSS variables and turns off when the mouse leaves the window', async () => {
    mockMatchMedia([FINE_POINTER])
    const { unmount } = render(<CursorSpotlight />)

    move(120, 45)
    await waitFor(() => expect(root.dataset.spotlight).toBe('on'))
    expect(root.style.getPropertyValue('--mx')).toBe('120px')
    expect(root.style.getPropertyValue('--my')).toBe('45px')

    move(300, 200)
    await waitFor(() => expect(root.style.getPropertyValue('--mx')).toBe('300px'))

    document.dispatchEvent(new MouseEvent('mouseout', { relatedTarget: null }))
    expect(root.dataset.spotlight).toBe('off')

    unmount()
    expect(root.dataset.spotlight).toBeUndefined()
  })

  it('ignores touch even on a device that also has a mouse', async () => {
    mockMatchMedia([FINE_POINTER])
    render(<CursorSpotlight />)
    move(10, 10, 'touch')
    await nextFrame()
    expect(root.dataset.spotlight).toBeUndefined()
  })

  it.each([
    ['phones and tablets without a mouse', []],
    ['reduced motion', [FINE_POINTER, REDUCED_MOTION]],
  ])('stays off for %s', async (_case, matching) => {
    mockMatchMedia(matching)
    render(<CursorSpotlight />)
    move(50, 50)
    await nextFrame()
    expect(root.dataset.spotlight).toBeUndefined()
    expect(root.style.getPropertyValue('--mx')).toBe('')
  })
})
