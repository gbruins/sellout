import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import OpeningCountdown from '../OpeningCountdown.vue'
import { useServiceStore } from '@/stores/service'

const NOW = new Date('2026-12-19T03:44:55Z')
const START = '2026-12-20T00:00:00Z' // 20 h 15 m 5 s after NOW

const mountCountdown = (startAt = START) => {
    const pinia = createPinia()
    setActivePinia(pinia)
    return mount(OpeningCountdown, { props: { startAt }, global: { plugins: [pinia] } })
}

const timeText = (wrapper: ReturnType<typeof mountCountdown>) =>
    wrapper.get('[data-test="opening-countdown-time"]').text().replace(/\s+/g, ' ').replace(/ ,/g, ',')

describe('OpeningCountdown', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        vi.setSystemTime(NOW)
    })

    afterEach(() => vi.useRealTimers())

    it('shows "Opening in" and the time left in words', () => {
        const wrapper = mountCountdown()

        expect(wrapper.text()).toContain('Opening in')
        expect(timeText(wrapper)).toBe('20 hours, 15 minutes, 5 seconds')
    })

    it('ticks down every second', async () => {
        const wrapper = mountCountdown()

        await vi.advanceTimersByTimeAsync(1000)
        expect(timeText(wrapper)).toBe('20 hours, 15 minutes, 4 seconds')

        await vi.advanceTimersByTimeAsync(5000)
        expect(timeText(wrapper)).toBe('20 hours, 14 minutes, 59 seconds')
    })

    it('uses singular units for one', () => {
        const wrapper = mountCountdown(new Date(NOW.getTime() + (86400 + 3600 + 60 + 1) * 1000).toISOString())

        expect(timeText(wrapper)).toBe('1 day, 1 hour, 1 minute, 1 second')
    })

    it('counts on the server clock, not the device clock', () => {
        const pinia = createPinia()
        setActivePinia(pinia)
        // The device clock is 10 minutes slow
        useServiceStore().serverOffsetMs = 10 * 60 * 1000

        const wrapper = mount(OpeningCountdown, { props: { startAt: START }, global: { plugins: [pinia] } })

        expect(timeText(wrapper)).toBe('20 hours, 5 minutes, 5 seconds')
    })

    it('says "Opening now" once the start time arrives', async () => {
        const wrapper = mountCountdown(new Date(NOW.getTime() + 2000).toISOString())

        await vi.advanceTimersByTimeAsync(2000)

        expect(wrapper.find('[data-test="opening-countdown-time"]').exists()).toBe(false)
        expect(wrapper.get('[data-test="opening-now"]').text()).toBe('Opening now…')
    })

    it('shows each unit as a tile, with a normal-weight label under its number and no visible commas', () => {
        const wrapper = mountCountdown()
        const tiles = wrapper.findAll('[data-test="opening-countdown-part"]')

        expect(tiles.map((tile) => [tile.element.firstElementChild?.textContent, tile.get('[data-test="opening-countdown-label"]').text()])).toEqual([
            ['20', 'hours'],
            ['15', 'minutes'],
            ['5', 'seconds'],
        ])
        for(const tile of tiles) {
            expect(tile.classes()).toEqual(expect.arrayContaining(['flex-col', 'items-center', 'bg-track']))
            expect(tile.get('[data-test="opening-countdown-label"]').classes()).toEqual(expect.arrayContaining(['font-normal', 'text-xs']))
        }
        // The commas between units are only for screen readers
        for(const comma of wrapper.findAll('[data-test="opening-countdown-time"] > span:not([data-test])')) {
            expect(comma.classes()).toContain('sr-only')
        }
    })

    it('only shows a days tile when the opening is more than a day away', () => {
        expect(mountCountdown().findAll('[data-test="opening-countdown-label"]').map((label) => label.text())).not.toContain('days')

        const later = mountCountdown(new Date(NOW.getTime() + (2 * 86400 + 2 * 3600 + 2 * 60 + 2) * 1000).toISOString())
        expect(later.findAll('[data-test="opening-countdown-label"]').map((label) => label.text())).toEqual(['days', 'hours', 'minutes', 'seconds'])
    })

    it('is a timer for assistive tech, so every tick is not announced', () => {
        expect(mountCountdown().find('[role="timer"]').exists()).toBe(true)
    })
})
