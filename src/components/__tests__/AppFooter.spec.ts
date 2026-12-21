import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AppFooter from '../AppFooter.vue'

describe('AppFooter', () => {
    it('links to the leaderboard', () => {
        const footer = mount(AppFooter, { global: { stubs: { RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } } })
        const link = footer.get('[data-test="footer-leaderboard"]')

        expect(link.text()).toBe('Leaderboard')
        expect(link.attributes('href')).toBe('/leaderboard')
    })
})
