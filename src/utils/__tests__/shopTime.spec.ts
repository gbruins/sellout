import { describe, expect, it } from 'vitest'
import { formatShopDate, formatShopRange, formatShopTime, formatShopZone, isSameShopDay } from '../shopTime'

describe('shopTime', () => {
    it('formats in Los Angeles standard time (PST) in winter', () => {
        const t = '2026-01-10T02:30:00.000Z'
        expect(formatShopDate(t)).toBe('Friday, January 9')
        expect(formatShopTime(t)).toBe('6:30 PM')
        expect(formatShopZone(t)).toBe('PST')
    })

    it('formats in daylight time (PDT) in summer, a different UTC offset', () => {
        const t = '2026-07-10T02:30:00.000Z'
        expect(formatShopTime(t)).toBe('7:30 PM')
        expect(formatShopZone(t)).toBe('PDT')
    })

    it('switches offset across the daylight saving change (2026-03-08)', () => {
        expect(formatShopTime('2026-03-08T09:59:00.000Z')).toBe('1:59 AM')
        expect(formatShopTime('2026-03-08T10:00:00.000Z')).toBe('3:00 AM')
    })

    it('does not depend on the device time zone', () => {
        const original = process.env.TZ
        process.env.TZ = 'Asia/Tokyo'
        expect(formatShopTime('2026-07-10T02:30:00.000Z')).toBe('7:30 PM')
        process.env.TZ = original
    })

    it('formats a range, repeating the date when it spans midnight', () => {
        expect(formatShopRange('2026-10-16T20:00:00.000Z', '2026-10-17T02:00:00.000Z'))
            .toEqual({ date: 'Friday, October 16', times: '1:00 PM – 7:00 PM PDT' })
        expect(formatShopRange('2026-10-17T05:00:00.000Z', '2026-10-17T08:00:00.000Z'))
            .toEqual({ date: 'Friday, October 16', times: '10:00 PM – Saturday, October 17, 1:00 AM PDT' })
    })

    it('formats in a tenant timezone other than the default (specs/004-multi-tenant-supabase T033)', () => {
        const t = '2026-07-10T02:30:00.000Z'
        expect(formatShopTime(t, 'America/New_York')).toBe('10:30 PM')
        expect(formatShopZone(t, 'America/New_York')).toBe('EDT')
    })
})

describe('isSameShopDay', () => {
    // Saturday 2026-12-19 in Los Angeles (PST, UTC-8) runs from 08:00Z on the 19th to 08:00Z on the 20th
    const tonightAt5 = '2026-12-20T01:00:00.000Z'

    it("counts the shop's own day, not UTC's", () => {
        // 4:30 PM Pacific is already the 20th in UTC, but still the 19th at the shop
        expect(isSameShopDay(tonightAt5, '2026-12-20T00:30:00.000Z')).toBe(true)
        // 12:05 AM Pacific on the 19th
        expect(isSameShopDay(tonightAt5, '2026-12-19T08:05:00.000Z')).toBe(true)
    })

    it('is false the day before and once midnight passes at the shop', () => {
        expect(isSameShopDay(tonightAt5, '2026-12-19T07:59:00.000Z')).toBe(false)
        expect(isSameShopDay(tonightAt5, '2026-12-20T08:00:00.000Z')).toBe(false)
    })

    it('uses the time zone it is given', () => {
        // 11:30 PM Pacific on the 19th is already the 20th in Chicago
        expect(isSameShopDay(tonightAt5, '2026-12-20T07:30:00.000Z', 'America/Los_Angeles')).toBe(true)
        expect(isSameShopDay(tonightAt5, '2026-12-20T07:30:00.000Z', 'America/Chicago')).toBe(false)
    })

    it('accepts epoch milliseconds, as the server clock gives them', () => {
        expect(isSameShopDay(tonightAt5, new Date('2026-12-19T20:00:00.000Z').getTime())).toBe(true)
    })
})
