import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ServiceClosedCard from '../ServiceClosedCard.vue'
import { stubApi } from '@/test/stubApi'

const mountCard = (subscribe: (email: string) => Promise<unknown>, props: Record<string, unknown> = {}) => {
    stubApi({ subscribe: { subscribe } })
    return mount(ServiceClosedCard, {
        props: { service: null, ...props },
        global: { plugins: [createPinia()] },
    })
}

describe('ServiceClosedCard subscribe form', () => {
    it('subscribes a valid email and shows a confirmation', async () => {
        const subscribe = vi.fn<(value: string) => Promise<unknown>>().mockResolvedValue({ subscribed: true })
        const wrapper = mountCard(subscribe)

        await wrapper.get('[data-test="subscribe-email"]').setValue('visitor@example.com')
        await wrapper.get('form').trigger('submit')
        await flushPromises()

        expect(subscribe).toHaveBeenCalledWith('visitor@example.com')
        expect(wrapper.find('[data-test="subscribe-success"]').exists()).toBe(true)
        expect(wrapper.find('[data-test="subscribe-email"]').exists()).toBe(false)
    })

    it('shows a validation error for a malformed email and never calls the API', async () => {
        const subscribe = vi.fn<(value: string) => Promise<unknown>>()
        const wrapper = mountCard(subscribe)

        await wrapper.get('[data-test="subscribe-email"]').setValue('not-an-email')
        await wrapper.get('form').trigger('submit')
        await flushPromises()

        expect(subscribe).not.toHaveBeenCalled()
        expect(wrapper.get('[data-test="subscribe-validation-error"]').text()).toContain('valid email')
        expect(wrapper.find('[data-test="subscribe-success"]').exists()).toBe(false)
    })

    it('shows an error message if the API call fails, and the form stays visible', async () => {
        const subscribe = vi.fn<(value: string) => Promise<unknown>>().mockRejectedValue(new Error('network error'))
        const wrapper = mountCard(subscribe)

        await wrapper.get('[data-test="subscribe-email"]').setValue('visitor@example.com')
        await wrapper.get('form').trigger('submit')
        await flushPromises()

        expect(wrapper.get('[data-test="subscribe-api-error"]').text()).toMatch(/wrong/i)
        expect(wrapper.find('[data-test="subscribe-email"]').exists()).toBe(true)
    })
})

describe('ServiceClosedCard copy', () => {
    it('labels the email field for assistive tech and autofill', () => {
        const wrapper = mountCard(vi.fn<(value: string) => Promise<unknown>>())
        expect(wrapper.get('label[for="subscribe-email"]').text()).toBe('Email address')
        expect(wrapper.get('[data-test="subscribe-email"]').attributes('autocomplete')).toBe('email')
    })

    it('says sold out rather than closed when the service sold out', () => {
        expect(mountCard(vi.fn<(value: string) => Promise<unknown>>(), { soldOut: true }).text()).toContain("We're sold out for tonight")
        expect(mountCard(vi.fn<(value: string) => Promise<unknown>>()).text()).toContain("We're closed right now")
    })

    it('explains how it works whether or not a service is scheduled', () => {
        const next = { id: 's1', start_at: '2026-12-19T23:00:00Z', end_at: '2026-12-20T02:00:00Z', notes: null, inventory_count: 40, max_per_order: 4 }
        expect(mountCard(vi.fn<(value: string) => Promise<unknown>>()).find('[data-test="how-it-works"]').exists()).toBe(true)
        expect(mountCard(vi.fn<(value: string) => Promise<unknown>>(), { service: next }).find('[data-test="how-it-works"]').exists()).toBe(true)
    })
})

describe('ServiceClosedCard countdown', () => {
    it('counts down to the next service, and not when none is scheduled', () => {
        const next = { id: 's1', start_at: new Date(Date.now() + 3600 * 1000).toISOString(), end_at: new Date(Date.now() + 4 * 3600 * 1000).toISOString(), notes: null, inventory_count: 40, max_per_order: 4 }
        expect(mountCard(vi.fn<(value: string) => Promise<unknown>>(), { service: next }).find('[data-test="opening-countdown"]').text()).toContain('Opening in')
        expect(mountCard(vi.fn<(value: string) => Promise<unknown>>()).find('[data-test="opening-countdown"]').exists()).toBe(false)
    })
})

describe('ServiceClosedCard tonight', () => {
    // 5 to 8 PM Pacific on Saturday 2026-12-19
    const tonight = { id: 's1', start_at: '2026-12-20T01:00:00.000Z', end_at: '2026-12-20T04:00:00.000Z', notes: null, inventory_count: 40, max_per_order: 4 }
    const at = (iso: string) => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date(iso))
        return mountCard(vi.fn<(value: string) => Promise<unknown>>(), { service: tonight })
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
