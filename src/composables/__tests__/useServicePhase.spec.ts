import { describe, expect, it } from 'vitest'
import { LAST_CALL_THRESHOLD, phaseFor } from '../useServicePhase'

describe('phaseFor', () => {
    it('is open while more than the last-call threshold is left', () => {
        expect(phaseFor('open', LAST_CALL_THRESHOLD + 1)).toBe('open')
    })

    it('is last call from the threshold down to one', () => {
        expect(phaseFor('open', LAST_CALL_THRESHOLD)).toBe('lastCall')
        expect(phaseFor('open', 1)).toBe('lastCall')
    })

    it('is sold out when the server says so, or when nothing is left', () => {
        expect(phaseFor('sold_out', 0)).toBe('soldOut')
        expect(phaseFor('open', 0)).toBe('soldOut')
    })

    it('has no phase when no service is running or the status is unknown', () => {
        expect(phaseFor('upcoming', 10)).toBeNull()
        expect(phaseFor('none', 0)).toBeNull()
        expect(phaseFor(null, 0)).toBeNull()
    })
})
