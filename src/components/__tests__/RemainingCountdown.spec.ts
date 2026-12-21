import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import RemainingCountdown from '../RemainingCountdown.vue'
import { useServiceStore } from '@/stores/service'

function mountCountdown(status: 'open' | 'sold_out' | 'upcoming', remaining: number) {
    const service = useServiceStore()
    service.status = status
    service.remaining = remaining
    service.service = { id: 's', start_at: '', end_at: '', notes: null, inventory_count: 20, max_per_order: 4 }

    return mount(RemainingCountdown, { global: { stubs: { PhoneSubscribeForm: { template: '<form data-test="subscribe" />' }, PushOptIn: { template: '<div data-test="push-opt-in" />' } } } })
}

describe('RemainingCountdown', () => {
    beforeEach(() => setActivePinia(createPinia()))

    it('shows the count out of the batch while open, without the alert form', () => {
        const wrapper = mountCountdown('open', 12)

        expect(wrapper.get('[data-test="remaining-countdown"]').attributes('data-phase')).toBe('open')
        expect(wrapper.get('[data-test="remaining"]').text()).toBe('12')
        expect(wrapper.text()).toContain('of 20 left')
        expect(wrapper.get('[role="status"]').text()).toBe('12 pizzas remaining')
        expect(wrapper.find('[data-test="subscribe"]').exists()).toBe(false)
        expect(wrapper.find('[data-test="push-opt-in"]').exists()).toBe(false)
    })

    it('switches to last call at the threshold', () => {
        const wrapper = mountCountdown('open', 3)

        expect(wrapper.get('[data-test="remaining-countdown"]').attributes('data-phase')).toBe('lastCall')
        expect(wrapper.text()).toContain('Almost gone!')
    })

    it('offers the opening alert once sold out', () => {
        const wrapper = mountCountdown('sold_out', 0)

        expect(wrapper.get('[data-test="remaining-countdown"]').attributes('data-phase')).toBe('soldOut')
        expect(wrapper.text()).toContain('all claimed')
        expect(wrapper.get('[role="status"]').text()).toBe('Sold out')
        expect(wrapper.find('[data-test="subscribe"]').exists()).toBe(true)
        expect(wrapper.find('[data-test="push-opt-in"]').exists()).toBe(true)
    })

    it('renders nothing when no service is running', () => {
        const wrapper = mountCountdown('upcoming', 20)
        expect(wrapper.find('[data-test="remaining-countdown"]').exists()).toBe(false)
    })
})
