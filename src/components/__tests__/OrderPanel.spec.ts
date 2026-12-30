import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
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

    it('fills one named spot per pizza, sums up other items in a line, and shows no prices', () => {
        const wrapper = mountPanel([line('1', 'pep', 'Pepperoni', 2), line('2', 'loaf', 'Sourdough loaf', 1)])

        expect(wrapper.findAll('[data-test="slot"][data-filled]')).toHaveLength(2)
        expect(wrapper.get('[data-test="order-slots"]').attributes('aria-label')).toBe('2 of 4 pizzas in your order')
        // A line of 2 fills two spots, each with its own remove button; the other two stay open
        expect(wrapper.findAll('[data-test="slot"]')).toHaveLength(4)
        expect(wrapper.findAll('[data-test="slot"][data-filled]').map((s) => s.text())).toEqual(['Pepperoni', 'Pepperoni'])
        expect(wrapper.findAll('[data-test="remove-one"]')).toHaveLength(2)
        expect(wrapper.get('[data-test="order-other"]').text()).toBe('+ 1 other item')
        expect(wrapper.text()).toContain('Up to 4 per order')
        // Prices never appear in this panel
        expect(wrapper.text()).not.toMatch(/\d+\.\d{2}/)
        expect(wrapper.get('[data-test="checkout"]').attributes('data-link')).toBeDefined()
    })

    it('hides the other items line when there are none', () => {
        const wrapper = mountPanel([line('1', 'pep', 'Pepperoni', 1)])
        expect(wrapper.find('[data-test="order-other"]').exists()).toBe(false)
    })

    it('shows four open spots and a prompt instead of checkout for an empty order', () => {
        const wrapper = mountPanel([])

        expect(wrapper.get('[data-test="order-empty"]').text()).toBe('Add a pizza to get started')
        expect(wrapper.findAll('[data-test="slot"]')).toHaveLength(4)
        expect(wrapper.find('[data-test="checkout"]').exists()).toBe(false)
    })

    it('names the item on each remove-one button', () => {
        const wrapper = mountPanel([line('1', 'pep', 'Pepperoni', 1)])
        expect(wrapper.get('[data-test="remove-one"]').attributes('aria-label')).toBe('Remove one Pepperoni')
    })

    it('hides the remove buttons while a checkout is in progress', async () => {
        const wrapper = mountPanel([line('1', 'pep', 'Pepperoni', 1)])
        useCartStore().cart!.checkout_in_progress = true
        await nextTick()
        expect(wrapper.find('[data-test="remove-one"]').exists()).toBe(false)
    })

    describe('pinned order button', () => {
        let notify: (isIntersecting: boolean, bottom: number) => Promise<void>

        beforeEach(() => {
            vi.stubGlobal('IntersectionObserver', class {
                constructor(callback: (entries: unknown[]) => void) {
                    notify = async (isIntersecting, bottom) => {
                        callback([{ isIntersecting, boundingClientRect: { bottom } }])
                        await nextTick()
                    }
                }

                observe() {}
                disconnect() {}
            })
        })
        afterEach(() => vi.unstubAllGlobals())

        it('appears once the panel has scrolled off the top, and leaves when it is back', async () => {
            const wrapper = mountPanel([line('1', 'pep', 'Pepperoni', 1)])
            await nextTick()
            expect(wrapper.find('[data-test="cart-indicator"]').exists()).toBe(false)

            await notify(false, -10)
            expect(wrapper.find('[data-test="cart-indicator"]').exists()).toBe(true)

            await notify(true, 200)
            expect(wrapper.find('[data-test="cart-indicator"]').exists()).toBe(false)
        })

        it('stays away for a hidden panel (phones) and for an empty order', async () => {
            const withPizza = mountPanel([line('1', 'pep', 'Pepperoni', 1)])
            await nextTick()
            await notify(false, 0)
            expect(withPizza.find('[data-test="cart-indicator"]').exists()).toBe(false)

            const empty = mountPanel([])
            await nextTick()
            await notify(false, -10)
            expect(empty.find('[data-test="cart-indicator"]').exists()).toBe(false)
        })
    })
})
