import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import OrderPizzaTile from '../OrderPizzaTile.vue'

const mountTile = (image_thumb?: string | null) => mount(OrderPizzaTile, {
    props: { line: { id: '1', qty: 1, price_subtotal: 2000, product: { id: 'p', title: 'Cheese pizza', base_price: 2000, image_thumb } } },
})

describe('OrderPizzaTile', () => {
    beforeEach(() => setActivePinia(createPinia()))

    it('shows the product thumbnail instead of the icon', () => {
        const wrapper = mountTile('https://cdn.test/cheese-thumb.webp')

        expect(wrapper.get('img').attributes()).toMatchObject({ src: 'https://cdn.test/cheese-thumb.webp', alt: 'Cheese pizza' })
        expect(wrapper.find('[data-test="tile-icon"]').exists()).toBe(false)
        expect(wrapper.text()).toBe('Cheese pizza')
        expect(wrapper.find('[data-test="remove-one"]').exists()).toBe(true)
    })

    it('falls back to the icon when the product has no picture', () => {
        const wrapper = mountTile(null)

        expect(wrapper.find('img').exists()).toBe(false)
        expect(wrapper.find('[data-test="tile-icon"]').exists()).toBe(true)
    })

    it('falls back to the icon when the picture fails to load', async () => {
        const wrapper = mountTile('https://cdn.test/gone.webp')
        await wrapper.get('img').trigger('error')

        expect(wrapper.find('img').exists()).toBe(false)
        expect(wrapper.find('[data-test="tile-icon"]').exists()).toBe(true)
    })
})
