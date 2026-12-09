import { describe, expect, it } from 'vitest'
import { formatDuration } from '../duration'

describe('formatDuration', () => {
    it('shows minutes and seconds under an hour', () => {
        expect(formatDuration(0)).toBe('0:00')
        expect(formatDuration(38 * 60 + 12)).toBe('38:12')
    })

    it('adds hours past an hour', () => {
        expect(formatDuration(3760)).toBe('1:02:40')
    })

    it('never goes negative and drops fractions', () => {
        expect(formatDuration(-5)).toBe('0:00')
        expect(formatDuration(61.9)).toBe('1:01')
    })
})
