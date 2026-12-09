import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import PizzaList from '../PizzaList.vue'

const menu = {
    id: 'm', title: 'Friday Menu', description: null,
    products: [
        { id: 'p1', title: 'Margherita', description: 'Tomato and basil', base_price: 2200 },
        { id: 'p2', title: 'Pepperoni', description: null, base_price: 2450 },
    ],
}

describe('PizzaList', () => {
    it('renders menu products with formatted prices and order buttons', () => {
        const wrapper = mount(PizzaList, { props: { menu } })

        expect(wrapper.findAll('li')).toHaveLength(2)
        // No visible heading, and the internal menu title (e.g. "Friday Menu") is never shown to visitors
        expect(wrapper.find('h2').exists()).toBe(false)
        expect(wrapper.text()).not.toContain('Friday Menu')
        expect(wrapper.text()).toContain('Margherita')
        expect(wrapper.text()).toContain('Tomato and basil')
        expect(wrapper.findAll('[data-test="price"]').map((p) => p.text())).toEqual(['22.00', '24.50'])
        expect(wrapper.findAll('[data-test="order"]')).toHaveLength(2)
    })

    it('adds one of the product per tap', async () => {
        const wrapper = mount(PizzaList, { props: { menu } })

        await wrapper.findAll('[data-test="order"]')[0]!.trigger('click')

        expect(wrapper.emitted('order')?.[0]?.[0]).toMatchObject({ id: 'p1', title: 'Margherita' })
        expect(wrapper.emitted('order')?.[0]?.[1]).toBe(1)
    })

    it('shows a message when there is no menu or it is empty', () => {
        expect(mount(PizzaList, { props: { menu: null } }).get('[data-test="no-menu"]').text()).toContain('Menu not available yet')
        expect(mount(PizzaList, { props: { menu: { ...menu, products: [] } } }).find('[data-test="no-menu"]').exists()).toBe(true)
    })

    it('disables ordering when disabled', () => {
        const wrapper = mount(PizzaList, { props: { menu, disabled: true } })

        expect(wrapper.findAll('[data-test="order"]').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    })

    it('tells visitors the per-order cap up front, and says nothing when it is unknown', () => {
        const wrapper = mount(PizzaList, { props: { menu, maxPerOrder: 4, remaining: 20 } })
        expect(wrapper.text()).toContain('Max 4 pizzas per order')
        expect(mount(PizzaList, { props: { menu, maxPerOrder: 1 } }).text()).toContain('Max 1 pizza per order')

        expect(mount(PizzaList, { props: { menu } }).text()).not.toContain('per order')
    })

    describe('only pizzas (limited products) are capped', () => {
        const mixed = {
            ...menu,
            products: [
                { id: 'p1', title: 'Margherita', description: null, base_price: 2200, limited: true },
                { id: 'd1', title: 'Soda', description: null, base_price: 300, limited: false },
            ],
        }

        it('says "Order full" on pizzas once the order holds the most pizzas allowed, but not on other items', async () => {
            const wrapper = mount(PizzaList, { props: { menu: mixed, pizzaFull: true } })
            const [pizza, soda] = wrapper.findAll('[data-test="order"]')

            expect(pizza!.attributes('disabled')).toBeDefined()
            expect(pizza!.text()).toBe('Order full')
            expect(pizza!.attributes('aria-label')).toBe('Your order has the most pizzas allowed')

            expect(soda!.attributes('disabled')).toBeUndefined()
            await soda!.trigger('click')
            expect(wrapper.emitted('order')?.[0]).toMatchObject([{ id: 'd1' }, 1])
        })

        it('says "Sold out" on pizzas only when tonight is sold out', () => {
            const wrapper = mount(PizzaList, { props: { menu: mixed, soldOut: true } })
            const [pizza, soda] = wrapper.findAll('[data-test="order"]')

            expect(pizza!.text()).toBe('Sold out')
            expect(pizza!.attributes('disabled')).toBeDefined()
            expect(soda!.attributes('disabled')).toBeUndefined()
        })

        it('caps a product without the flag, as an older server would send', () => {
            const wrapper = mount(PizzaList, { props: { menu, pizzaFull: true } })

            expect(wrapper.findAll('[data-test="order"]').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
        })

        it('hides the per-order note when no product on the menu is limited', () => {
            const drinksOnly = { ...menu, products: [mixed.products[1]!] }

            expect(mount(PizzaList, { props: { menu: drinksOnly, maxPerOrder: 2 } }).text()).not.toContain('per order')
        })
    })

    it('shows an out-of-stock product but does not let it be ordered', async () => {
        const withSoldOut = { ...menu, products: [{ ...menu.products[0]!, available: false }, menu.products[1]!] }
        const wrapper = mount(PizzaList, { props: { menu: withSoldOut } })

        expect(wrapper.findAll('li')).toHaveLength(2)
        expect(wrapper.findAll('[data-test="out-of-stock"]')).toHaveLength(1)

        const [soldOut, inStock] = wrapper.findAll('[data-test="order"]')
        expect(soldOut!.attributes('disabled')).toBeDefined()
        expect(soldOut!.attributes('aria-label')).toBe('Margherita is out of stock')

        // The other card is unaffected
        expect(inStock!.attributes('disabled')).toBeUndefined()
        await inStock!.trigger('click')
        expect(wrapper.emitted('order')?.[0]).toMatchObject([{ id: 'p2' }, 1])
    })

    describe('sections by product type', () => {
        const mixed = {
            ...menu,
            products: [
                { id: 'p1', title: 'Margherita', description: null, base_price: 2200, product_type: 1, type_name: 'Pizza', limited: true },
                { id: 'd1', title: 'Soda', description: null, base_price: 300, product_type: 2, type_name: 'Drinks', limited: false, available: false },
                { id: 'p2', title: 'Pepperoni', description: null, base_price: 2450, product_type: 1, type_name: 'Pizza', limited: true },
            ],
        }

        it('shows one titled section per type, in menu order', () => {
            const wrapper = mount(PizzaList, { props: { menu: mixed } })

            const sections = wrapper.findAll('[data-test="menu-section"]')
            expect(wrapper.findAll('[data-test="section-title"]').map((h) => h.text())).toEqual(['Pizza', 'Drinks'])
            expect(sections[0]!.findAll('h4').map((h) => h.text())).toEqual(['Margherita', 'Pepperoni'])
            // An out-of-stock product still shows in its section
            expect(sections[1]!.find('[data-test="out-of-stock"]').exists()).toBe(true)
        })

        it('puts the per-order note on the Pizza heading, not the page header', () => {
            const wrapper = mount(PizzaList, { props: { menu: mixed, maxPerOrder: 4 } })

            const notes = wrapper.findAll('[data-test="max-per-order"]')
            expect(notes).toHaveLength(1)
            expect(wrapper.findAll('[data-test="menu-section"]')[0]!.text()).toContain('Max 4 pizzas per order')
        })

        it('shows no section headings when the menu has a single type', () => {
            const pizzasOnly = { ...mixed, products: [mixed.products[0]!, mixed.products[2]!] }
            const wrapper = mount(PizzaList, { props: { menu: pizzasOnly, maxPerOrder: 4 } })

            expect(wrapper.find('[data-test="section-title"]').exists()).toBe(false)
            expect(wrapper.findAll('h3').map((h) => h.text())).toEqual(['Margherita', 'Pepperoni'])
            expect(wrapper.get('section').attributes('aria-label')).toBe('Menu')
            expect(wrapper.text()).toContain('Max 4 pizzas per order')
        })
    })

    it('names the product on each add button for screen readers', () => {
        const wrapper = mount(PizzaList, { props: { menu } })

        expect(wrapper.findAll('[data-test="order"]').map((b) => b.attributes('aria-label'))).toEqual(['Add Margherita to your order', 'Add Pepperoni to your order'])
    })

    it('marks the most claimed product', () => {
        const wrapper = mount(PizzaList, { props: { menu, highlightId: 'p2' } })

        const badges = wrapper.findAll('[data-test="most-claimed"]')
        expect(badges).toHaveLength(1)
        expect(wrapper.findAll('li')[1]!.find('[data-test="most-claimed"]').exists()).toBe(true)
    })

    it('shows progress only on the card being added', () => {
        const wrapper = mount(PizzaList, { props: { menu, disabled: true, addingId: 'p2' } })

        const buttons = wrapper.findAll('[data-test="order"]')
        expect(buttons[0]!.text()).toBe('Add to order')
        expect(buttons[1]!.text()).toBe('Adding…')

        // The card being added gets the animated border; the others don't
        const cards = wrapper.findAll('[data-slot="card"]')
        expect(cards[0]!.classes()).not.toContain('card-adding')
        expect(cards[1]!.classes()).toContain('card-adding')
    })

    it('shows the product photo when there is one', () => {
        const withImage = { ...menu, products: [{ ...menu.products[0]!, image: 'https://example.com/m.jpg' }] }
        const wrapper = mount(PizzaList, { props: { menu: withImage } })

        expect(wrapper.get('[data-test="product-image"]').attributes('src')).toBe('https://example.com/m.jpg')
    })
})
