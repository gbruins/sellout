import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ServiceClosedCard from '../ServiceClosedCard.vue'
import { stubApi } from '@/test/stubApi'
import { useServiceStore } from '@/stores/service'

type Signup = (phone: string, consentText: string) => Promise<unknown>

const mountCard = (signup: Signup, props: Record<string, unknown> = {}, smsAlerts = true, smsNumber: string | null = null) => {
    stubApi({ textAlerts: { signup } })
    const pinia = createPinia()
    setActivePinia(pinia)
    useServiceStore().smsAlerts = smsAlerts
    useServiceStore().smsNumber = smsNumber
    return mount(ServiceClosedCard, {
        props: { service: null, ...props },
        global: { plugins: [pinia] },
    })
}

const submit = async (wrapper: ReturnType<typeof mountCard>, phone: string) => {
    await wrapper.get('[data-test="text-alerts-phone"]').setValue(phone)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
}

describe('ServiceClosedCard text signup', () => {
    it('signs up a phone with the consent wording, then says to reply YES', async () => {
        const signup = vi.fn<Signup>().mockResolvedValue({ status: 'check_texts' })
        const wrapper = mountCard(signup)

        await submit(wrapper, '(555) 555-0123')

        expect(signup).toHaveBeenCalledWith('(555) 555-0123', expect.stringContaining('Reply STOP'))
        expect(wrapper.get('[data-test="text-alerts-success"]').text()).toContain('reply YES')
        expect(wrapper.find('[data-test="text-alerts-phone"]').exists()).toBe(false)
    })

    it('says to text START when no text comes, linking the number to text', async () => {
        const wrapper = mountCard(vi.fn<Signup>().mockResolvedValue({ status: 'check_texts' }), {}, true, '+15304604662')
        expect(wrapper.find('[data-test="sms-start-hint"]').exists()).toBe(false)

        await submit(wrapper, '(555) 555-0123')

        const hint = wrapper.get('[data-test="sms-start-hint"]')
        expect(hint.text()).toBe('No text after a minute? Text START to (530) 460-4662 instead.')
        expect(hint.get('a').attributes('href')).toBe('sms:+15304604662')
    })

    it('leaves the START hint out when the server gives no number', async () => {
        const wrapper = mountCard(vi.fn<Signup>().mockResolvedValue({ status: 'check_texts' }))
        await submit(wrapper, '(555) 555-0123')
        expect(wrapper.find('[data-test="sms-start-hint"]').exists()).toBe(false)
    })

    it('rejects a number that is not a US phone without calling the API', async () => {
        const signup = vi.fn<Signup>()
        const wrapper = mountCard(signup)

        await submit(wrapper, '555-0123')

        expect(signup).not.toHaveBeenCalled()
        expect(wrapper.get('[data-test="text-alerts-error"]').text()).toContain('valid US mobile')
    })

    it('shows the server saying the number is invalid', async () => {
        const signup = vi.fn<Signup>().mockRejectedValue({ response: { status: 400, data: { data: { code: 'invalid_phone' } } } })
        const wrapper = mountCard(signup)

        await submit(wrapper, '555-555-0123')

        expect(wrapper.get('[data-test="text-alerts-error"]').text()).toContain('valid US mobile')
        expect(wrapper.find('[data-test="text-alerts-phone"]').exists()).toBe(true)
    })

    it('says to try later when rate limited, and something went wrong otherwise', async () => {
        const limited = mountCard(vi.fn<Signup>().mockRejectedValue({ response: { status: 429 } }))
        await submit(limited, '555-555-0123')
        expect(limited.get('[data-test="text-alerts-error"]').text()).toMatch(/try again later/i)

        const broken = mountCard(vi.fn<Signup>().mockRejectedValue(new Error('network error')))
        await submit(broken, '555-555-0123')
        expect(broken.get('[data-test="text-alerts-error"]').text()).toMatch(/wrong/i)
    })

    it('shows the consent wording and a labelled phone field', () => {
        const wrapper = mountCard(vi.fn<Signup>())
        expect(wrapper.get('label[for="text-alerts-phone"]').text()).toBe('Mobile number')
        expect(wrapper.get('[data-test="text-alerts-phone"]').attributes('type')).toBe('tel')
        expect(wrapper.get('[data-test="text-alerts-consent"]').text()).toContain('Msg & data rates may apply')
    })

    it('offers no text signup, and leaves no empty box, when the server cannot send texts', () => {
        const wrapper = mountCard(vi.fn<Signup>(), {}, false)
        expect(wrapper.find('[data-test="text-alerts-phone"]').exists()).toBe(false)
        expect(wrapper.find('[data-test="text-alerts-box"]').exists()).toBe(false)
    })

    it('sets the signup off in its own box with a heading, in place of the form\'s own prompt', () => {
        const box = mountCard(vi.fn<Signup>()).get('[data-test="text-alerts-box"]')
        expect(box.get('h2').text()).toBe('Get a text when we open')
        expect(box.text()).toContain('Be first in line for the next batch.')
        expect(box.text()).not.toContain("Get a text when we're next open.")
        expect(box.find('[data-test="text-alerts-phone"]').exists()).toBe(true)
    })
})

describe('ServiceClosedCard copy', () => {
    it('says sold out rather than closed when the service sold out', () => {
        expect(mountCard(vi.fn<Signup>(), { soldOut: true }).text()).toContain("We're sold out for tonight")
        expect(mountCard(vi.fn<Signup>()).text()).toContain("We're closed right now")
    })

    it('explains how it works whether or not a service is scheduled', () => {
        const next = { id: 's1', start_at: '2026-12-19T23:00:00Z', end_at: '2026-12-20T02:00:00Z', notes: null, inventory_count: 40, max_per_order: 4 }
        expect(mountCard(vi.fn<Signup>()).find('[data-test="how-it-works"]').exists()).toBe(true)
        expect(mountCard(vi.fn<Signup>(), { service: next }).find('[data-test="how-it-works"]').exists()).toBe(true)
    })
})

describe('ServiceClosedCard countdown', () => {
    it('counts down to the next service, and not when none is scheduled', () => {
        const next = { id: 's1', start_at: new Date(Date.now() + 3600 * 1000).toISOString(), end_at: new Date(Date.now() + 4 * 3600 * 1000).toISOString(), notes: null, inventory_count: 40, max_per_order: 4 }
        expect(mountCard(vi.fn<Signup>(), { service: next }).find('[data-test="opening-countdown"]').text()).toContain('Opening in')
        expect(mountCard(vi.fn<Signup>()).find('[data-test="opening-countdown"]').exists()).toBe(false)
    })
})

describe('ServiceClosedCard tonight', () => {
    // 5 to 8 PM Pacific on Saturday 2026-12-19
    const tonight = { id: 's1', start_at: '2026-12-20T01:00:00.000Z', end_at: '2026-12-20T04:00:00.000Z', notes: null, inventory_count: 40, max_per_order: 4 }
    const at = (iso: string) => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date(iso))
        return mountCard(vi.fn<Signup>(), { service: tonight })
    }

    afterEach(() => vi.useRealTimers())

    it('says TONIGHT! instead of the date, keeping the time, when the service is today', () => {
        // 10:42 AM Pacific, same day
        const wrapper = at('2026-12-19T18:42:00.000Z')

        const tonightLine = wrapper.get('[data-test="service-tonight"]')
        expect(tonightLine.text()).toBe('Tonight!')
        expect(tonightLine.classes()).toContain('uppercase')
        expect(wrapper.find('[data-test="service-date"]').exists()).toBe(false)
        expect(wrapper.get('[data-test="service-times"]').text()).toBe('5:00 PM – 8:00 PM PST')
    })

    it("still says TONIGHT! after 4 PM Pacific, when UTC has already moved to tomorrow", () => {
        const wrapper = at('2026-12-20T00:30:00.000Z')

        expect(wrapper.find('[data-test="service-tonight"]').exists()).toBe(true)
    })

    it('shows the date as before when the service is another day', () => {
        // 10:42 AM Pacific the day before
        const wrapper = at('2026-12-18T18:42:00.000Z')

        expect(wrapper.find('[data-test="service-tonight"]').exists()).toBe(false)
        expect(wrapper.get('[data-test="service-date"]').text()).toBe('Saturday, December 19')
        expect(wrapper.get('[data-test="service-times"]').text()).toBe('5:00 PM – 8:00 PM PST')
    })

    it('switches to TONIGHT! when midnight passes at the shop, without a reload', async () => {
        // 11:59:58 PM Pacific on the 18th
        const wrapper = at('2026-12-19T07:59:58.000Z')
        expect(wrapper.find('[data-test="service-tonight"]').exists()).toBe(false)

        await vi.advanceTimersByTimeAsync(3000)

        expect(wrapper.find('[data-test="service-tonight"]').exists()).toBe(true)
    })
})
