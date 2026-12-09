import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useCartStore } from '@/stores/cart'
import { useServiceStore } from '@/stores/service'
import { useOrderLimits } from '../useOrderLimits'

const line = (id: string, productId: string, qty: number) => ({ id, qty, price_subtotal: 0, product: { id: productId, title: productId, base_price: 0 } })

function setup({ remaining = 20, maxPerOrder = 4 } = {}) {
    const service = useServiceStore()
    service.service = { id: 's', start_at: '', end_at: '', notes: null, inventory_count: 40, max_per_order: maxPerOrder }
    service.remaining = remaining
    service.menu = {
        id: 'm', title: 'Menu', description: null,
        products: [
            { id: 'pizza', title: 'Pizza', description: null, base_price: 2000, limited: true },
            { id: 'bread', title: 'Bread', description: null, base_price: 800, limited: false },
        ],
    }
    return useCartStore()
}

describe('useOrderLimits', () => {
    beforeEach(() => setActivePinia(createPinia()))

    it('splits the order into pizzas and other items, counting only pizzas', () => {
        const cart = setup()
        cart.cart = {
            id: 'c', num_items: 6, price_subtotal: 0, grand_total: 0, customer_note: null, checkout_in_progress: false,
            cart_items: [line('1', 'pizza', 2), line('2', 'bread', 3), line('3', 'gone-from-menu', 1)],
        }

        const { pizzaLines, otherLines, pizzaCount, pizzaFull } = useOrderLimits()

        // A product no longer on the menu counts as a pizza (the safe side)
        expect(pizzaLines.value.map((l) => l.id)).toEqual(['1', '3'])
        expect(otherLines.value.map((l) => l.id)).toEqual(['2'])
        expect(pizzaCount.value).toBe(3)
        expect(pizzaFull.value).toBe(false)
    })

    it('is full at the per-order cap', () => {
        const cart = setup({ maxPerOrder: 2 })
        cart.cart = { id: 'c', num_items: 2, price_subtotal: 0, grand_total: 0, customer_note: null, checkout_in_progress: false, cart_items: [line('1', 'pizza', 2)] }

        expect(useOrderLimits().pizzaFull.value).toBe(true)
    })

    it('is full when the order already has every pizza left, even under the cap', () => {
        const cart = setup({ remaining: 1, maxPerOrder: 4 })
        cart.cart = { id: 'c', num_items: 1, price_subtotal: 0, grand_total: 0, customer_note: null, checkout_in_progress: false, cart_items: [line('1', 'pizza', 1)] }

        expect(useOrderLimits().pizzaFull.value).toBe(true)
    })
})
