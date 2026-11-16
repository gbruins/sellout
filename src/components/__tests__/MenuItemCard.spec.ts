import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import MenuItemCard from '../MenuItemCard.vue'

const product = { id: 'p1', title: 'Margherita', description: null, base_price: 2200 }

function mountCard(extra: Record<string, unknown> = {}) {
    return mount(MenuItemCard, { props: { product: { ...product, ...extra }, maxQty: 5 } })
}

const content = (wrapper: ReturnType<typeof mountCard>) => wrapper.get('[data-slot="card-content"]')

describe('MenuItemCard picture', () => {
    it('shows the picture with the owner alt text, without the text-only padding', () => {
        const wrapper = mountCard({ image: 'https://cdn.test/m-card.webp', image_alt: 'A blistered margherita' })

        expect(wrapper.get('[data-test="product-image"]').attributes('alt')).toBe('A blistered margherita')
        expect(content(wrapper).classes()).not.toContain('pt-6')
    })

    it('falls back to the title for alt text', () => {
        const wrapper = mountCard({ image: 'https://cdn.test/m-card.webp' })

        expect(wrapper.get('[data-test="product-image"]').attributes('alt')).toBe('Margherita')
    })

    it('uses the text-only layout when there is no picture', () => {
        const wrapper = mountCard()

        expect(wrapper.find('[data-test="product-image"]').exists()).toBe(false)
        expect(content(wrapper).classes()).toContain('pt-6')
    })

    it('switches to the text-only layout when the picture fails to load', async () => {
        const wrapper = mountCard({ image: 'https://cdn.test/deleted.webp' })

        await wrapper.get('[data-test="product-image"]').trigger('error')

        expect(wrapper.find('[data-test="product-image"]').exists()).toBe(false)
        expect(content(wrapper).classes()).toContain('pt-6')
    })
})
