import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AppHeader from '../AppHeader.vue'
import type { ServiceStatus } from '@/api'
import { useCartStore } from '@/stores/cart'
import { useServiceStore } from '@/stores/service'

const route = { name: 'home' as string | undefined }
vi.mock('vue-router', () => ({ useRoute: () => route, RouterLink: { template: '<a><slot /></a>' } }))

function mountHeader(name: string | undefined, status: ServiceStatus | null, items = 0) {
    route.name = name
    const service = useServiceStore()
    service.status = status
    service.remaining = 10
    service.shop = { name: 'S', address_line1: '1 Oven Way', address_line2: null, address_city: 'Portland', address_state: 'OR', address_postal_code: '97201', phone: null }
    useCartStore().cart = { id: 'c', num_items: items, price_subtotal: 0, grand_total: 0, customer_note: null, checkout_in_progress: false, cart_items: [] }

    const wrapper = mount(AppHeader)
    return {
        cart: wrapper.find('[data-test="cart-indicator"]').exists(),
        pickup: wrapper.find('[data-test="pickup-info"]').exists(),
        badge: wrapper.find('[data-test="store-badge"]').exists() ? wrapper.get('[data-test="store-badge"]').text() : null,
    }
}

describe('AppHeader', () => {
    beforeEach(() => setActivePinia(createPinia()))

    it('shows pickup instead of the order button on the home page while a service runs', () => {
        expect(mountHeader('home', 'open', 2)).toMatchObject({ cart: false, pickup: true })
        expect(mountHeader('home', 'sold_out', 2)).toMatchObject({ cart: false, pickup: true })
    })

    it('keeps the order button on other pages', () => {
        expect(mountHeader('leaderboard', 'open')).toMatchObject({ cart: true, pickup: false })
    })

    it.each(['cart', 'order-complete'])('hides the order button on the %s page', (name) => {
        expect(mountHeader(name, 'open', 2)).toMatchObject({ cart: false, pickup: false })
    })

    it('keeps the way back to a non-empty order when the home page is closed', () => {
        expect(mountHeader('home', 'upcoming', 1)).toMatchObject({ cart: true, pickup: false })
        expect(mountHeader('home', 'upcoming', 0)).toMatchObject({ cart: false, pickup: false })
    })

    it('shows neither until the route and the service are known', () => {
        expect(mountHeader(undefined, 'open')).toMatchObject({ cart: false, pickup: false })
        expect(mountHeader('home', null)).toMatchObject({ cart: false, pickup: false })
    })

    it.each(['cart', 'order-complete'])('shows no store status on the %s page', (name) => {
        expect(mountHeader(name, 'open', 2).badge).toBeNull()
        expect(mountHeader(name, 'sold_out', 2).badge).toBeNull()
    })

    it.each([['open', 'Live'], ['sold_out', 'Sold out'], ['upcoming', 'Closed'], [null, 'Checking…']] as const)('labels the %s status "%s"', (status, label) => {
        expect(mountHeader('home', status).badge).toBe(label)
    })
})
