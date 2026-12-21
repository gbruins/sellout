import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import LeaderboardView from '../LeaderboardView.vue'
import { stubApi } from '@/test/stubApi'

const mountPage = (top: () => Promise<unknown>) => {
    const spy = vi.fn(top)
    stubApi({ leaderboard: { top: spy } })
    return { wrapper: mount(LeaderboardView), top: spy }
}

describe('LeaderboardView', () => {
    it('lists the top customers with their order counts, highlighting the top three', async () => {
        const { wrapper } = mountPage(async () => [
            { rank: 1, display_name: 'Ada L.', order_count: 7 },
            { rank: 2, display_name: 'Grace H.', order_count: 3 },
            { rank: 3, display_name: null, order_count: 2 },
            { rank: 4, display_name: 'Linus T.', order_count: 1 },
        ])
        await flushPromises()

        const rows = wrapper.findAll('[data-test="leaderboard-row"]')
        expect(rows.map((row) => row.text())).toEqual(['1Ada L.7 orders', '2Grace H.3 orders', '3Mystery pizza fan2 orders', '4Linus T.1 order'])
        expect(rows.map((row) => row.attributes('data-variant'))).toEqual(['top', 'top', 'top', 'default'])
    })

    it('invites the first order when the board is empty', async () => {
        const { wrapper } = mountPage(async () => [])
        await flushPromises()

        expect(wrapper.get('[data-test="leaderboard-empty"]').text()).toContain('Your name could be first')
    })

    it('offers a retry when loading fails', async () => {
        let fail = true
        const { wrapper, top } = mountPage(async () => {
            if(fail) throw new Error('down')
            return [{ rank: 1, display_name: 'Ada L.', order_count: 2 }]
        })
        await flushPromises()

        expect(wrapper.find('[data-test="leaderboard-failed"]').exists()).toBe(true)

        fail = false
        await wrapper.get('[data-test="leaderboard-failed"] button').trigger('click')
        await flushPromises()

        expect(top).toHaveBeenCalledTimes(2)
        expect(wrapper.findAll('[data-test="leaderboard-row"]')).toHaveLength(1)
    })
})
