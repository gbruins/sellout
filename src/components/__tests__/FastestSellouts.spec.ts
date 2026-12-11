import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import FastestSellouts from '../FastestSellouts.vue'
import { useServiceStore } from '@/stores/service'
import { stubApi } from '@/test/stubApi'

const past = [
    { service_id: 'a', start_at: '2026-11-20T01:00:00Z', sold_out_after_seconds: 600 },
    { service_id: 'b', start_at: '2026-11-27T01:00:00Z', sold_out_after_seconds: 900 },
]

function seed(status: 'open' | 'sold_out' | 'upcoming', remaining: number, extra: { sold_out_after_seconds?: number | null } = {}) {
    const service = useServiceStore()
    service.status = status
    service.remaining = remaining
    service.service = { id: 'tonight', start_at: '2026-12-11T01:00:00Z', end_at: '', notes: null, inventory_count: 20, max_per_order: 4, ...extra }
    return service
}

const rankedRows = (wrapper: ReturnType<typeof mount>) => wrapper.findAll('ol [data-test="leaderboard-row"]')

describe('FastestSellouts', () => {
    beforeEach(() => {
        setActivePinia(createPinia())
        vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
        vi.setSystemTime(new Date('2026-12-11T01:05:00Z'))
    })
    afterEach(() => vi.useRealTimers())

    it('ranks past nights and ticks a live Tonight row while open', async () => {
        stubApi({ service: { getSellouts: async () => past } })
        seed('open', 12)
        const wrapper = mount(FastestSellouts)
        await flushPromises()

        const rows = rankedRows(wrapper)
        expect(rows).toHaveLength(2)
        expect(rows[0]!.attributes('data-variant')).toBe('top')
        expect(rows[0]!.get('[data-test="time"]').text()).toBe('10:00')

        const tonight = wrapper.get('[data-test="tonight"]')
        expect(tonight.attributes('data-variant')).toBe('live')
        expect(tonight.text()).toContain('Live')
        expect(tonight.get('[data-test="time"]').text()).toBe('5:00')

        vi.advanceTimersByTime(3000)
        await nextTick()
        expect(wrapper.get('[data-test="tonight"] [data-test="time"]').text()).toBe('5:03')
    })

    it('shows the final time once tonight is paid out, and never lists tonight twice', async () => {
        stubApi({ service: { getSellouts: async () => [{ service_id: 'tonight', start_at: '2026-12-11T01:00:00Z', sold_out_after_seconds: 420 }, ...past] } })
        seed('sold_out', 0, { sold_out_after_seconds: 420 })
        const wrapper = mount(FastestSellouts)
        await flushPromises()

        expect(rankedRows(wrapper)).toHaveLength(2)
        const tonight = wrapper.get('[data-test="tonight"]')
        expect(tonight.attributes('data-variant')).toBe('final')
        expect(tonight.text()).toContain('Final')
        expect(tonight.get('[data-test="time"]').text()).toBe('7:00')
    })

    it('hides Tonight while sold out on unpaid holds', async () => {
        stubApi({ service: { getSellouts: async () => past } })
        seed('sold_out', 0)
        const wrapper = mount(FastestSellouts)
        await flushPromises()

        expect(wrapper.find('[data-test="tonight"]').exists()).toBe(false)
        expect(rankedRows(wrapper)).toHaveLength(2)
    })

    it('reloads the board when tonight\'s final time arrives', async () => {
        const getSellouts = vi.fn<() => Promise<unknown>>(async () => past)
        stubApi({ service: { getSellouts } })
        const service = seed('open', 1)
        mount(FastestSellouts)
        await flushPromises()
        expect(getSellouts).toHaveBeenCalledTimes(1)

        service.status = 'sold_out'
        service.remaining = 0
        service.service = { ...service.service!, sold_out_after_seconds: 300 }
        await flushPromises()

        expect(getSellouts).toHaveBeenCalledTimes(2)
    })

    it('is hidden with no entries and no running service', async () => {
        stubApi({ service: { getSellouts: async () => [] } })
        seed('upcoming', 20)
        const wrapper = mount(FastestSellouts)
        await flushPromises()

        expect(wrapper.find('[data-test="fastest-sellouts"]').exists()).toBe(false)
    })
})
