import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ProductImage from '../ProductImage.vue'

describe('ProductImage', () => {
    it('renders nothing when there is no picture', () => {
        const wrapper = mount(ProductImage, { props: { src: null, alt: 'Margherita', variant: 'card' } })

        expect(wrapper.find('img').exists()).toBe(false)
        expect(wrapper.emitted('visible')).toEqual([[false]])
    })

    it('renders a lazy picture with its alt text', () => {
        const wrapper = mount(ProductImage, { props: { src: 'https://cdn.test/m-card.webp', alt: 'Margherita', variant: 'card' } })
        const img = wrapper.get('[data-test="product-image"]')

        expect(img.attributes()).toMatchObject({ src: 'https://cdn.test/m-card.webp', alt: 'Margherita', loading: 'lazy' })
        expect(img.classes()).toContain('aspect-4/3')
        expect(wrapper.emitted('visible')).toEqual([[true]])
    })

    it('uses the small square framing for a thumb', () => {
        const wrapper = mount(ProductImage, { props: { src: 'https://cdn.test/m-thumb.webp', alt: 'Margherita', variant: 'thumb' } })

        expect(wrapper.get('img').classes()).toEqual(expect.arrayContaining(['size-14', 'object-cover']))
    })

    it('removes itself when the picture fails to load, and tries again for a new src', async () => {
        const wrapper = mount(ProductImage, { props: { src: 'https://cdn.test/gone.webp', alt: 'Margherita', variant: 'card' } })

        await wrapper.get('img').trigger('error')
        expect(wrapper.find('img').exists()).toBe(false)
        expect(wrapper.emitted('visible')).toEqual([[true], [false]])

        await wrapper.setProps({ src: 'https://cdn.test/new.webp' })
        expect(wrapper.get('img').attributes('src')).toBe('https://cdn.test/new.webp')
    })
})
