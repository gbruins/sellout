import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import PrivacyView from '../PrivacyView.vue'
import TermsView from '../TermsView.vue'
import SmsView from '../SmsView.vue'
import { useServiceStore } from '@/stores/service'
import { stubApi } from '@/test/stubApi'

// What Twilio's A2P 10DLC review checks on each page
describe('policy pages', () => {
    beforeEach(() => {
        setActivePinia(createPinia())
    })

    it('Privacy Policy: titled, names the brand, and carries the required SMS statement', () => {
        const text = mount(PrivacyView).text()

        expect(text).toContain('Privacy Policy')
        expect(text).toContain('Sellout Pizza')
        expect(text).toContain('We do not sell or share your SMS opt-in data or personal information with third parties for marketing purposes')
        expect(text).toContain('first name and last initial')
    })

    it('Terms & Conditions: titled, names the brand, and has SMS Terms with the rates disclosure', () => {
        const text = mount(TermsView).text()

        expect(text).toContain('Terms & Conditions')
        expect(text).toContain('Sellout Pizza')
        expect(text).toContain('SMS Terms')
        expect(text).toContain('Message and data rates may apply')
        expect(text).toContain('STOP')
        expect(text).toContain('HELP')
    })

    it('shows the shop phone to contact, when known', () => {
        useServiceStore().shop = { name: 'Sellout Pizza', phone: '(555) 555-0100', address_line1: null, address_line2: null, address_city: null, address_state: null, address_postal_code: null }

        expect(mount(TermsView).get('[data-test="legal-contact"]').text()).toContain('(555) 555-0100')
    })
})

describe('/sms page', () => {
    beforeEach(() => {
        setActivePinia(createPinia())
        stubApi({ textAlerts: { signup: async () => ({ status: 'check_texts' }) } })
    })

    it('shows both opt-ins, with the wording customers see, even while texting is off', () => {
        const page = mount(SmsView)

        expect(page.get('[data-test="sms-order-consent"]').text()).toContain('Reply STOP to opt out')
        expect(page.get('[data-test="sms-open-confirm"]').text()).toContain('Reply YES')
        expect(page.get('[data-test="text-alerts-phone"]').attributes('disabled')).toBeDefined()
        expect(page.find('[data-test="text-alerts-coming-soon"]').exists()).toBe(true)
        expect(page.get('[data-test="text-alerts-consent"]').text()).toContain('Msg & data rates may apply')
    })

    it('lets customers sign up once texting is on, and links the terms and privacy policy', () => {
        useServiceStore().smsAlerts = true
        const page = mount(SmsView)

        expect(page.get('[data-test="text-alerts-phone"]').attributes('disabled')).toBeUndefined()
        expect(page.find('[data-test="text-alerts-coming-soon"]').exists()).toBe(false)
        const hrefs = page.findAll('[data-test="sms-policy-links"] a').map((a) => a.attributes('href'))
        expect(hrefs).toEqual(expect.arrayContaining(['/terms', '/privacy']))
    })
})
