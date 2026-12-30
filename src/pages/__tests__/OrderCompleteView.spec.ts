import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import OrderCompleteView from '../OrderCompleteView.vue'
import { POLL_INTERVAL_MS, REFRESH_INTERVAL_MS, SLOW_AFTER_MS } from '@/composables/useOrderConfirmation'
import { stubApi } from '@/test/stubApi'
import { useServiceStore } from '@/stores/service'

let query: Record<string, string> = {}
vi.mock('vue-router', () => ({ useRoute: () => ({ query }), RouterLink: { template: '<a><slot /></a>' } }))

const complete = {
    status: 'complete' as const,
    pickup_code: 142,
    billing_email: 'jane@example.com',
    has_phone: false,
    sms_alerts: null,
    items: [{ id: 'i1', title: 'Margherita', qty: 2, price_subtotal: 4400 }],
    price_subtotal: 4400,
    sales_tax: 396,
    grand_total: 4796,
    kitchen_status: 'queued' as const,
    orders_ahead: 2,
    wait_minutes: 12,
    estimated_ready_at: '2026-11-07T20:12:00.000Z',
}

const mountPage = (confirmation: (sessionId: string) => Promise<unknown>, closedAt: string | null = '2026-11-07T20:00:00.000Z', textAlerts: Record<string, unknown> = {}) => {
    setActivePinia(createPinia())
    const forget = vi.fn<(...args: never[]) => unknown>()
    const confirm = vi.fn<(sessionId: string) => Promise<unknown>>(confirmation)
    stubApi({
        orders: { confirmation: confirm },
        textAlerts,
        cart: { credentials: () => ({ id: 'cart-1', token: 't' }), get: async () => ({ data: { id: 'cart-1', closed_at: closedAt, cart_items: [] } }), forget },
    })
    const wrapper = mount(OrderCompleteView)
    return { wrapper, confirm, forget }
}

describe('OrderCompleteView', () => {
    afterEach(() => {
        vi.useRealTimers()
        query = {}
    })

    it('says the order could not be found when there is no session id, and never claims payment', async () => {
        const { wrapper, confirm } = mountPage(async () => complete)
        await flushPromises()

        expect(confirm).not.toHaveBeenCalled()
        expect(wrapper.text()).toContain("We couldn't find that order")
        expect(wrapper.text()).not.toContain('Thank you for your order')
    })

    it('shows the pickup code, order contents and receipt email, then forgets the closed cart', async () => {
        query = { session_id: 'cs_test_1' }
        const { wrapper, confirm, forget } = mountPage(async () => complete)
        await flushPromises()

        expect(confirm).toHaveBeenCalledWith('cs_test_1')
        expect(wrapper.get('[data-test="pickup-code"]').text()).toBe('142')
        expect(wrapper.get('[data-test="pickup-ticket"]').text()).toContain('Show this code at pickup')
        expect(wrapper.get('[data-test="order-items"]').text()).toContain('2 × Margherita')
        expect(wrapper.get('[data-test="order-total"]').text()).toBe('47.96')
        expect(wrapper.text()).toContain('jane@example.com')
        expect(wrapper.get('[data-test="ready-email"]').text()).toContain('jane@example.com')
        expect(forget).toHaveBeenCalled()
    })

    it('does not promise a ready email when the order has no billing email', async () => {
        query = { session_id: 'cs_test_1' }
        const { wrapper } = mountPage(async () => ({ ...complete, billing_email: null }))
        await flushPromises()

        expect(wrapper.get('[data-test="pickup-code"]').text()).toBe('142')
        expect(wrapper.find('[data-test="ready-email"]').exists()).toBe(false)
    })

    it('keeps a newer, still-open cart', async () => {
        query = { session_id: 'cs_test_1' }
        const { forget } = mountPage(async () => complete, null)
        await flushPromises()

        expect(forget).not.toHaveBeenCalled()
    })

    it('keeps polling while pending, tells the customer when it is slow, then shows the code', async () => {
        vi.useFakeTimers()
        query = { session_id: 'cs_test_1' }
        let paid = false
        const { wrapper, confirm } = mountPage(async () => (paid ? complete : { status: 'pending' }))
        await flushPromises()
        expect(wrapper.text()).toContain('Confirming your order')

        await vi.advanceTimersByTimeAsync(SLOW_AFTER_MS + POLL_INTERVAL_MS)
        expect(wrapper.text()).toContain('Still confirming your payment')
        expect(wrapper.text()).not.toContain('Thank you for your order')

        paid = true
        await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS)
        await flushPromises()
        expect(confirm.mock.calls.length).toBeGreaterThan(2)
        expect(wrapper.get('[data-test="pickup-code"]').text()).toBe('142')
    })

    it('reports an unknown session instead of polling forever', async () => {
        query = { session_id: 'cs_test_gone' }
        const { wrapper, confirm } = mountPage(async () => { throw { response: { status: 404 } } })
        await flushPromises()

        expect(confirm).toHaveBeenCalledTimes(1)
        expect(wrapper.text()).toContain("We couldn't find that order")
    })

    it('shows the wait estimate, and refreshes it until the kitchen completes the order', async () => {
        vi.useFakeTimers()
        query = { session_id: 'cs_test_1' }
        const updates = [
            complete,
            { ...complete, kitchen_status: 'in_progress' as const, orders_ahead: 0, wait_minutes: 4 },
            { ...complete, kitchen_status: 'completed' as const, orders_ahead: 0, wait_minutes: null, estimated_ready_at: null },
        ]
        const { wrapper, confirm, forget } = mountPage(async () => updates.shift()!)
        await flushPromises()

        expect(wrapper.get('[data-test="eta-wait"]').text()).toBe('Ready in about 10–15 min')
        expect(wrapper.get('[data-test="eta-ahead"]').text()).toBe('2 orders ahead of you')

        await vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS)
        expect(wrapper.get('[data-test="order-eta"]').text()).toContain('In the oven!')

        await vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS)
        expect(wrapper.get('[data-test="order-eta"]').text()).toContain('Ready at the window!')

        // Completed: no more refreshing, and the cart was only forgotten once
        await vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS * 3)
        expect(confirm).toHaveBeenCalledTimes(3)
        expect(forget).toHaveBeenCalledTimes(1)
    })

    it('shows no estimate for an order with nothing to bake', async () => {
        query = { session_id: 'cs_test_1' }
        const { wrapper } = mountPage(async () => ({ ...complete, wait_minutes: null, estimated_ready_at: null }))
        await flushPromises()

        expect(wrapper.find('[data-test="order-eta"]').exists()).toBe(false)
    })

    it('says alerts come by text when the order has a phone number', async () => {
        query = { session_id: 'cs_test_1' }
        const { wrapper } = mountPage(async () => ({ ...complete, has_phone: true }))
        await flushPromises()

        expect(wrapper.get('[data-test="ready-text"]').text()).toContain("We'll text you when your order goes in the oven")
        expect(wrapper.find('[data-test="ready-email"]').exists()).toBe(false)
    })

    it('offers a one-tap text signup with the order phone, then shows its last four digits', async () => {
        query = { session_id: 'cs_test_1' }
        const signupFromOrder = vi.fn<(sessionId: string, consent: string) => Promise<unknown>>().mockResolvedValue({ status: 'check_texts', phone_last4: '0123' })
        const { wrapper } = mountPage(async () => ({ ...complete, has_phone: true }), undefined, { signupFromOrder })
        useServiceStore().smsAlerts = true
        await flushPromises()

        await wrapper.get('[data-test="order-text-submit"]').trigger('click')
        await flushPromises()

        expect(signupFromOrder).toHaveBeenCalledWith('cs_test_1', expect.stringContaining('Reply STOP'))
        expect(wrapper.get('[data-test="order-text-success"]').text()).toContain('•••-0123')
    })

    it('says the number is already on the list instead of offering it again', async () => {
        query = { session_id: 'cs_test_1' }
        const { wrapper } = mountPage(async () => ({ ...complete, has_phone: true, sms_alerts: 'active' }))
        useServiceStore().smsAlerts = true
        await flushPromises()

        expect(wrapper.find('[data-test="order-text-active"]').exists()).toBe(true)
        expect(wrapper.find('[data-test="order-text-submit"]').exists()).toBe(false)
    })

    it('hides the text signup with no phone, after a STOP, or when texting is off', async () => {
        query = { session_id: 'cs_test_1' }
        for(const [order, smsAlerts] of [
            [{ ...complete, has_phone: false }, true],
            [{ ...complete, has_phone: true, sms_alerts: 'opted_out' }, true],
            [{ ...complete, has_phone: true }, false],
        ] as const) {
            const { wrapper } = mountPage(async () => order)
            useServiceStore().smsAlerts = smsAlerts
            await flushPromises()
            expect(wrapper.find('[data-test="order-text-opt-in"]').exists()).toBe(false)
        }
    })
})
