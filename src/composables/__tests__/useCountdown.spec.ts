import { describe, expect, it } from 'vitest'
import { countdownParts } from '../useCountdown'

const shown = (seconds: number) => countdownParts(seconds).map((p) => `${p.value} ${p.unit}`).join(', ')

describe('countdownParts', () => {
    it('splits hours, minutes and seconds', () => {
        expect(shown(20 * 3600 + 15 * 60 + 5)).toBe('20 hours, 15 minutes, 5 seconds')
    })

    it('adds days when the opening is more than a day away', () => {
        expect(shown(2 * 86400 + 3 * 3600 + 4 * 60 + 5)).toBe('2 days, 3 hours, 4 minutes, 5 seconds')
    })

    it('drops leading zero units but keeps smaller ones once a unit is shown', () => {
        expect(shown(5 * 60 + 3)).toBe('5 minutes, 3 seconds')
        expect(shown(86400)).toBe('1 days, 0 hours, 0 minutes, 0 seconds')
        expect(shown(3600 + 7)).toBe('1 hours, 0 minutes, 7 seconds')
    })

    it('always shows seconds, even at zero or below', () => {
        expect(shown(42)).toBe('42 seconds')
        expect(shown(0)).toBe('0 seconds')
        expect(shown(-5)).toBe('0 seconds')
    })
})
