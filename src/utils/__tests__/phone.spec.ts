import { describe, expect, it } from 'vitest'
import { formatUsPhone } from '../phone'

describe('formatUsPhone', () => {
    it('writes a US number the usual way, and leaves anything else alone', () => {
        expect(formatUsPhone('+15304604662')).toBe('(530) 460-4662')
        expect(formatUsPhone('+442079460958')).toBe('+442079460958')
    })
})
