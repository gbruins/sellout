import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import OrderEta from '../OrderEta.vue'
import { waitRange } from '@/utils/waitRange'

const mountEta = (props: InstanceType<typeof OrderEta>['$props']) => mount(OrderEta, { props })

describe('OrderEta', () => {
    it('shows the wait range and how many orders are ahead, with one ring segment lit', () => {
        const eta = mountEta({ kitchenStatus: 'queued', ordersAhead: 1, waitMinutes: 18 })

        expect(eta.get('[data-test="eta-wait"]').text()).toBe('Ready in about 15–20 min')
        expect(eta.get('[data-test="eta-ahead"]').text()).toBe('1 order ahead of you')
        expect(eta.get('[data-test="segmented-ring"]').attributes('data-lit')).toBe('1')
    })

    it('says you are next when nothing is ahead', () => {
        expect(mountEta({ kitchenStatus: 'queued', ordersAhead: 0, waitMinutes: 6 }).get('[data-test="eta-ahead"]').text()).toBe("You're next in line!")
    })

    it('shows the oven and ready stages', () => {
        const oven = mountEta({ kitchenStatus: 'in_progress', ordersAhead: 0, waitMinutes: 3 })
        const ready = mountEta({ kitchenStatus: 'completed', ordersAhead: 0, waitMinutes: null })

        expect(oven.text()).toContain('In the oven!')
        expect(oven.get('[data-test="segmented-ring"]').attributes('data-tone')).toBe('urgent')
        expect(ready.text()).toContain('Ready at the window!')
        expect(ready.get('[data-test="segmented-ring"]').attributes('data-lit')).toBe('3')
    })

    it('renders nothing without a status or an estimate', () => {
        expect(mountEta({ kitchenStatus: null, ordersAhead: 0, waitMinutes: null }).find('[data-test="order-eta"]').exists()).toBe(false)
        expect(mountEta({ kitchenStatus: 'queued', ordersAhead: 0, waitMinutes: null }).find('[data-test="order-eta"]').exists()).toBe(false)
    })
})

describe('waitRange', () => {
    it('gives the 5-minute window, never below 5–10', () => {
        expect(waitRange(12)).toEqual({ low: 10, high: 15 })
        expect(waitRange(15)).toEqual({ low: 15, high: 20 })
        expect(waitRange(0)).toEqual({ low: 5, high: 10 })
    })
})
