import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  LOG_LEVEL_STORAGE_KEY,
  createLogger,
  formatLine,
  resolveLogLevel,
  serializeError,
  setLogLevel,
  stringifyContext,
} from './logger'

afterEach(() => {
  setLogLevel('silent')
})

describe('createLogger', () => {
  it('writes only messages at or above the current level', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    setLogLevel('info')

    const logger = createLogger('test')
    logger.debug('hidden')
    logger.info('task added', { id: 'a1', total: 3 })
    logger.error('boom')

    expect(log).not.toHaveBeenCalled()
    expect(info).toHaveBeenCalledTimes(1)
    expect(info.mock.calls[0][0]).toMatch(/^\d{2}:\d{2}:\d{2}\.\d{3} INFO {2}\[test\] task added {"id":"a1","total":3}$/)
    expect(error).toHaveBeenCalledTimes(1)
  })

  it('writes debug through console.log when level is debug', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    setLogLevel('debug')
    createLogger('test').debug('step')
    expect(log.mock.calls[0][0]).toContain('DEBUG [test] step')
  })
})

describe('serializeError', () => {
  it('keeps name, message, code, stack and cause', () => {
    const cause = new Error('disk full')
    const error = Object.assign(new Error('save failed', { cause }), { code: 'E_SAVE' })
    const result = serializeError(error)
    expect(result).toMatchObject({ name: 'Error', message: 'save failed', code: 'E_SAVE' })
    expect(result.stack).toContain('save failed')
    expect(result.cause).toMatchObject({ message: 'disk full' })
  })

  it('handles non-Error values', () => {
    expect(serializeError('oops')).toEqual({ nonErrorValue: 'oops' })
    expect(serializeError({ a: 1 })).toEqual({ nonErrorValue: '{"a":1}' })
  })

  it('serializes errors nested in context instead of {}', () => {
    expect(stringifyContext({ error: new TypeError('bad') })).toContain('"message":"bad"')
  })
})

describe('formatLine', () => {
  it('truncates huge context and reports the full size', () => {
    const line = formatLine('info', 'm', 'big', { data: 'x'.repeat(5000) }, new Date(2026, 0, 1, 9, 5, 7, 42))
    expect(line.startsWith('09:05:07.042 INFO  [m] big {')).toBe(true)
    expect(line).toMatch(/truncated, \d+ chars total/)
    expect(line.length).toBeLessThan(2200)
  })
})

describe('resolveLogLevel', () => {
  it('takes the level from ?log= and remembers it', () => {
    expect(resolveLogLevel('?log=debug', localStorage)).toEqual({ level: 'debug', source: 'query' })
    expect(localStorage.getItem(LOG_LEVEL_STORAGE_KEY)).toBe('debug')
    expect(resolveLogLevel('', localStorage)).toEqual({ level: 'debug', source: 'storage' })
  })

  it('resets to default with ?log=info', () => {
    localStorage.setItem(LOG_LEVEL_STORAGE_KEY, 'debug')
    expect(resolveLogLevel('?log=info', localStorage)).toEqual({ level: 'info', source: 'query' })
    expect(localStorage.getItem(LOG_LEVEL_STORAGE_KEY)).toBeNull()
  })

  it('ignores unknown values and falls back to info', () => {
    expect(resolveLogLevel('?log=verbose', localStorage)).toEqual({ level: 'info', source: 'default' })
    expect(resolveLogLevel('', null)).toEqual({ level: 'info', source: 'default' })
  })
})
