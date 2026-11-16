import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import CartLine from '../CartLine.vue'
import type { CartLineData } from '@/api'

function line(product: Partial<CartLineData['product']> = {}): CartLineData {
    return { id: 'l1', qty: 2, price_subtotal: 4400, product: { id: 'p1', title: 'Margherita', base_price: 2200, ...product } }
}

function mountLine(data: CartLineData) {
    return mount(CartLine, { props: { line: data } })
}

describe('CartLine thumbnail', () => {
    beforeEach(() => setActivePinia(createPinia()))

    it('shows a thumbnail before the title when the product has one', () => {
        const wrapper = mountLine(line({ image_thumb: 'https://cdn.test/m-thumb.webp', image_alt: 'A blistered margherita' }))
        const img = wrapper.get('[data-test="product-image"]')

        expect(img.attributes()).toMatchObject({ src: 'https://cdn.test/m-thumb.webp', alt: 'A blistered margherita' })
        expect(wrapper.get('[data-test="cart-line"]').classes()).toContain('grid-cols-[auto_minmax(0,1fr)_auto]')
    })

    it('keeps the two-column layout, with no empty box, when there is no thumbnail', () => {
        const wrapper = mountLine(line())

        expect(wrapper.find('[data-test="product-image"]').exists()).toBe(false)
        expect(wrapper.get('[data-test="cart-line"]').classes()).toContain('grid-cols-[minmax(0,1fr)_auto]')
    })

    it('drops back to two columns when the thumbnail fails to load', async () => {
        const wrapper = mountLine(line({ image_thumb: 'https://cdn.test/deleted.webp' }))

        await wrapper.get('[data-test="product-image"]').trigger('error')

        expect(wrapper.find('[data-test="product-image"]').exists()).toBe(false)
        expect(wrapper.get('[data-test="cart-line"]').classes()).toContain('grid-cols-[minmax(0,1fr)_auto]')
    })
})
