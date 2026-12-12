import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ServiceWindow } from '@/api'
import HowItWorks from '../HowItWorks.vue'
import { useServiceStore } from '@/stores/service'

const service: ServiceWindow = {
    id: 's1', start_at: '2026-12-19T23:00:00Z', end_at: '2026-12-20T02:00:00Z',
    notes: null, inventory_count: 40, max_per_order: 4,
}

beforeEach(() => setActivePinia(createPinia()))

const mountIt = (props: { service: ServiceWindow | null }) => mount(HowItWorks, { props })

describe('HowItWorks', () => {
    it('explains the four steps without numbers when no service is scheduled', () => {
        const wrapper = mountIt({ service: null })
        expect(wrapper.findAll('[data-test="how-step"]')).toHaveLength(4)
        expect(wrapper.find('[data-test="how-chip"]').exists()).toBe(false)
        expect(wrapper.text()).toContain('when orders open')
        expect(wrapper.text()).toContain('Pickup only, no delivery')
    })

    it("fills in the scheduled service's cap and batch size", () => {
        const wrapper = mountIt({ service })
        expect(wrapper.findAll('[data-test="how-chip"]').map((c) => c.text())).toEqual(['Up to 4 per order', '40 pizzas this time'])
        expect(wrapper.text()).toContain('when this one starts')
    })

    it('hides a chip whose number is missing', () => {
        const wrapper = mountIt({ service: { ...service, inventory_count: 0 } })
        expect(wrapper.findAll('[data-test="how-chip"]').map((c) => c.text())).toEqual(['Up to 4 per order'])
    })

    it('shows the pickup address only when the shop has one', () => {
        expect(mountIt({ service: null }).find('[data-test="pickup-info"]').exists()).toBe(false)

        useServiceStore().shop = {
            name: 'Sellout', address_line1: '1 Oven Way', address_line2: null,
            address_city: 'Portland', address_state: 'OR', address_postal_code: '97201', phone: null,
        }
        expect(mountIt({ service: null }).get('[data-test="pickup-info"]').text()).toContain('1 Oven Way')
    })
})
