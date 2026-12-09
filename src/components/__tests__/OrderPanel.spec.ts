import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import OrderPanel from '../OrderPanel.vue'
import { useCartStore } from '@/stores/cart'
import { useServiceStore } from '@/stores/service'

const line = (id: string, productId: string, title: string, qty: number) => ({ id, qty, price_subtotal: 4000, product: { id: productId, title, base_price: 2000 } })

function mountPanel(items: ReturnType<typeof line>[]) {
    const service = useServiceStore()
    service.status = 'open'
    service.remaining = 20
    service.service = { id: 's', start_at: '', end_at: '', notes: null, inventory_count: 40, max_per_order: 4 }
    service.menu = {
        id: 'm', title: 'Menu', description: null,
        products: [
            { id: 'pep', title: 'Pepperoni', description: null, base_price: 2000, limited: true },
            { id: 'loaf', title: 'Sourdough loaf', description: null, base_price: 800, limited: false },
        ],
    }
    useCartStore().cart = {
        id: 'c', num_items: items.reduce((n, i) => n + i.qty, 0), price_subtotal: 4000, grand_total: 4000,
        customer_note: null, checkout_in_progress: false, cart_items: items,
    }

    return mount(OrderPanel, { global: { stubs: { RouterLink: { template: '<a data-link><slot /></a>' } } } })
}

describe('OrderPanel', () => {
    beforeEach(() => setActivePinia(createPinia()))

    it('lists pizzas with filled slots, other items in their own section, and no prices', () => {
        const wrapper = mountPanel([line('1', 'pep', 'Pepperoni', 2), line('2', 'loaf', 'Sourdough loaf', 1)])

        expect(wrapper.findAll('[data-test="slot"][data-filled]')).toHaveLength(2)
        expect(wrapper.get('[data-test="order-slots"]').attributes('aria-label')).toBe('2 of 4 pizzas in your order')
        expect(wrapper.findAll('[data-test="order-line"]')[0]!.text()).toContain('Pepperoni')
        expect(wrapper.get('[data-test="order-other"]').text()).toContain('Other items')
        expect(wrapper.get('[data-test="order-other"]').text()).toContain('Sourdough loaf')
        expect(wrapper.text()).toContain('Up to 4 per order')
        // Prices never appear in this panel
        expect(wrapper.text()).not.toMatch(/\d+\.\d{2}/)
        expect(wrapper.get('[data-test="checkout"]').attributes('data-link')).toBeDefined()
    })

    it('hides the other items section when there are none', () => {
        const wrapper = mountPanel([line('1', 'pep', 'Pepperoni', 1)])
        expect(wrapper.find('[data-test="order-other"]').exists()).toBe(false)
    })

    it('shows the empty message and a disabled checkout for an empty order', () => {
        const wrapper = mountPanel([])

        expect(wrapper.get('[data-test="order-empty"]').text()).toBe('No pizza yet. Add one before they are gone.')
        expect(wrapper.get('[data-test="checkout"]').attributes('aria-disabled')).toBe('true')
    })

    it('names the item on each remove-one button', () => {
        const wrapper = mountPanel([line('1', 'pep', 'Pepperoni', 1)])
        expect(wrapper.get('[data-test="remove-one"]').attributes('aria-label')).toBe('Remove one Pepperoni')
    })
})
