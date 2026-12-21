import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from 'vue-sonner'
import HomeView from '../HomeView.vue'
import { useServiceStore } from '@/stores/service'
import { stubApi } from '@/test/stubApi'

vi.mock('vue-sonner', () => ({ toast: { success: vi.fn<(...args: never[]) => unknown>(), error: vi.fn<(...args: never[]) => unknown>() } }))

const routerPush = vi.fn<(...args: never[]) => unknown>()
vi.mock('vue-router', () => ({ useRouter: () => ({ push: routerPush }), RouterLink: { template: '<a><slot /></a>' } }))

beforeEach(() => {
    vi.mocked(toast.success).mockClear()
    vi.mocked(toast.error).mockClear()
    routerPush.mockClear()
})

const win = { id: 's', start_at: '2026-10-17T19:00:00.000Z', end_at: '2026-10-18T02:00:00.000Z', notes: 'Pickup at the garage door', inventory_count: 60, max_per_order: 4 }
const base = { server_now: '2026-10-16T12:00:00.000Z', timezone: null, next_service: null }
const menu = { id: 'm', title: 'Menu', description: null, products: [{ id: 'p', title: 'Margherita', description: null, base_price: 2200 }] }
const emptyCart = { id: 'c1', num_items: 1, price_subtotal: 2200, grand_total: 2200, customer_note: null, checkout_in_progress: false, cart_items: [] }

// The layout loads the service status in the app; here the test loads it before mounting
const mountHome = async (
    getNext: () => Promise<unknown>,
    cart: Record<string, (...args: never[]) => unknown> = {},
    getSellouts: () => Promise<unknown> = async () => [],
) => {
    setActivePinia(createPinia())
    stubApi({ service: { getNext, getSellouts }, cart: { credentials: () => ({ id: null, token: null }), ...cart } })
    await useServiceStore().load()
    const wrapper = mount(HomeView)
    await flushPromises()
    return wrapper
}

describe('HomeView', () => {
    it('shows the next service in the shop time zone when closed', async () => {
        const wrapper = await mountHome(async () => ({ ...base, status: 'upcoming', service: win }))
        expect(wrapper.get('[data-test="service-date"]').text()).toBe('Saturday, October 17')
        expect(wrapper.get('[data-test="service-times"]').text()).toBe('12:00 PM – 7:00 PM PDT')
        expect(wrapper.get('[data-test="service-notes"]').text()).toBe('Pickup at the garage door')
        expect(wrapper.find('[data-test="service-hero"]').exists()).toBe(false)
    })

    it('shows an empty message when no service exists', async () => {
        const wrapper = await mountHome(async () => ({ ...base, status: 'none', service: null }))
        expect(wrapper.text()).toContain('No service scheduled')
    })

    it('shows the live view with pizzas remaining and the closing time when open', async () => {
        const wrapper = await mountHome(async () => ({ ...base, status: 'open', service: win, remaining: 41, menu: null }))
        expect(wrapper.get('[data-test="remaining-countdown"] [role="status"]').text()).toBe('41 pizzas remaining')
        expect(wrapper.get('[data-test="hero-status"]').text()).toBe('Open now')
        expect(wrapper.get('#hero-title').text()).toBe('Accepting orders')
        expect(wrapper.get('[data-test="hero-subline"]').text()).toBe('Open until 7:00 PM, or until we sell out.')
        // One ring segment per pizza in the batch, 41 of them lit
        expect(wrapper.get('[data-test="segmented-ring"]').attributes('data-lit')).toBe('41')
        expect(wrapper.text()).toContain('of 60 left')
        expect(wrapper.get('[data-test="steps"]').text()).toContain('Claim up to 4')
    })

    it('switches to last call when 3 or fewer pizzas are left', async () => {
        const wrapper = await mountHome(async () => ({ ...base, status: 'open', service: win, remaining: 3, menu: null }))
        expect(wrapper.get('[data-test="remaining-countdown"]').attributes('data-phase')).toBe('lastCall')
        expect(wrapper.get('[data-test="hero-status"]').text()).toBe('Last call')
        expect(wrapper.get('#hero-title').text()).toBe('Last call')
        expect(wrapper.get('[data-test="hero-subline"]').text()).toBe('Only 3 left. Open until 7:00 PM, or until we sell out.')
        expect(wrapper.get('[data-test="segmented-ring"]').attributes('data-tone')).toBe('urgent')
    })

    it('shows the fastest sellouts, with tonight ticking while open', async () => {
        const sellouts = [
            { service_id: 'a', start_at: '2026-10-10T19:00:00.000Z', sold_out_after_seconds: 38 * 60 + 12 },
            { service_id: 'b', start_at: '2026-10-03T19:00:00.000Z', sold_out_after_seconds: 3760 },
        ]
        const wrapper = await mountHome(async () => ({ ...base, status: 'open', service: win, remaining: 10, menu: null }), {}, async () => sellouts)

        const rows = wrapper.findAll('[data-test="fastest-sellouts"] li [data-test="time"]')
        expect(rows.map((r) => r.text())).toEqual(['38:12', '1:02:40'])
        expect(wrapper.get('[data-test="tonight"]').attributes('data-variant')).toBe('live')
        expect(wrapper.get('[data-test="tonight"]').text()).toContain('Live')
    })

    it('shows where to pick up when the shop has an address', async () => {
        const shop = { name: 'Sellout', address_line1: '1 Oven Way', address_line2: null, address_city: 'Portland', address_state: 'OR', address_postal_code: '97201', phone: '555-0100' }
        const wrapper = await mountHome(async () => ({ ...base, status: 'open', service: win, remaining: 5, menu: null, shop }))
        const pickup = wrapper.get('[data-test="pickup-info"]')
        expect(pickup.text()).toContain('1 Oven Way')
        // The hero is compact: street and city only
        expect(pickup.text()).toContain('Portland')
        expect(pickup.text()).not.toContain('97201')
        expect(pickup.find('a[href="tel:555-0100"]').exists()).toBe(true)
    })

    it('lists the menu products with prices and no currency symbol', async () => {
        const wrapper = await mountHome(async () => ({ ...base, status: 'open', service: win, remaining: 5, menu }))
        expect(wrapper.text()).toContain('Margherita')
        expect(wrapper.get('[data-test="price"]').text()).toBe('22.00')
    })

    it('shows the menu-not-available message when open without a menu', async () => {
        const wrapper = await mountHome(async () => ({ ...base, status: 'open', service: win, remaining: 5, menu: null }))
        expect(wrapper.text()).toContain('Menu not available yet')
    })

    it('shows sold out with the next service time, without the "accepting orders" hero', async () => {
        const next = { ...win, id: 'n', start_at: '2026-10-24T19:00:00.000Z', end_at: '2026-10-25T02:00:00.000Z', notes: null }
        const wrapper = await mountHome(async () => ({ ...base, status: 'sold_out', service: win, remaining: 0, menu: null, next_service: next, sms_alerts: true }))
        expect(wrapper.get('[data-test="hero-status"]').text()).toBe('Sold out')
        expect(wrapper.get('#hero-title').text()).toBe('Sold out')
        expect(wrapper.text()).not.toContain('Accepting orders')
        expect(wrapper.get('[data-test="hero-subline"]').text()).toBe('Every pizza is claimed for tonight. Next drop: Saturday, October 24, 12:00 PM – 7:00 PM PDT.')
        // The muted ring offers the opening alert
        expect(wrapper.get('[data-test="segmented-ring"]').attributes('data-tone')).toBe('muted')
        expect(wrapper.find('[data-test="remaining-countdown"] [data-test="text-alerts-phone"]').exists()).toBe(true)
    })

    it('shows tonight\'s final sell-out time once every pizza is paid for', async () => {
        const wrapper = await mountHome(async () => ({ ...base, status: 'sold_out', service: { ...win, sold_out_after_seconds: 41 * 60 + 7 }, remaining: 0, menu: null }))
        expect(wrapper.get('[data-test="tonight"]').attributes('data-variant')).toBe('final')
        expect(wrapper.get('[data-test="tonight"] [data-test="time"]').text()).toBe('41:07')
    })

    it('still lets other items be ordered once the pizzas sell out', async () => {
        const mixed = { ...menu, products: [{ ...menu.products[0]!, limited: true }, { id: 'b', title: 'Sourdough', description: null, base_price: 800, limited: false }] }
        const wrapper = await mountHome(async () => ({ ...base, status: 'sold_out', service: win, remaining: 0, menu: mixed }))
        const [pizza, bread] = wrapper.findAll('[data-test="order"]')
        expect(pizza!.attributes('disabled')).toBeDefined()
        expect(pizza!.text()).toBe('Sold out')
        expect(bread!.attributes('disabled')).toBeUndefined()
    })

    it('marks the most claimed pizza', async () => {
        const wrapper = await mountHome(async () => ({ ...base, status: 'open', service: win, remaining: 5, menu, most_claimed_product_id: 'p' }))
        expect(wrapper.get('[data-test="most-claimed"]').text()).toBe('Most claimed tonight')
    })

    it('keeps the menu visible but disables ordering when sold out', async () => {
        const wrapper = await mountHome(async () => ({ ...base, status: 'sold_out', service: win, remaining: 0, menu }))
        expect(wrapper.text()).toContain('Margherita')
        expect(wrapper.get('[data-test="order"]').attributes('disabled')).toBeDefined()
    })

    it('confirms an order with a toast that links to the order', async () => {
        const wrapper = await mountHome(
            async () => ({ ...base, status: 'open', service: win, remaining: 5, menu }),
            { create: async () => ({ data: { id: 'c1', cart_token: 't' } }), addItem: async () => ({ data: {} }), get: async () => ({ data: emptyCart }) },
        )

        await wrapper.get('[data-test="order"]').trigger('click')
        await flushPromises()

        expect(toast.success).toHaveBeenCalledWith('Margherita added to your order', expect.objectContaining({ action: expect.objectContaining({ label: 'View order' }) }))
        const action = vi.mocked(toast.success).mock.calls[0]![1]!.action as { onClick: () => void }
        action.onClick()
        expect(routerPush).toHaveBeenCalledWith('/cart')
        expect(toast.error).not.toHaveBeenCalled()
    })

    it('shows an error toast, not a success toast, when the order exceeds the limit', async () => {
        const err = { response: { status: 409, data: { data: { code: 'over_limit', max_per_order: 4, remaining: 3 } } } }
        const wrapper = await mountHome(
            async () => ({ ...base, status: 'open', service: win, remaining: 5, menu }),
            { create: async () => ({ data: { id: 'c1', cart_token: 't' } }), addItem: async () => { throw err }, get: async () => ({ data: emptyCart }) },
        )

        await wrapper.get('[data-test="order"]').trigger('click')
        await flushPromises()

        expect(toast.error).toHaveBeenCalledWith('You can order up to 3 pizzas.')
        expect(toast.success).not.toHaveBeenCalled()
    })

    it('shows an error notice and retries', async () => {
        const getNext = vi.fn<(...args: never[]) => Promise<unknown>>()
            .mockRejectedValueOnce(new Error('down'))
            .mockResolvedValueOnce({ ...base, status: 'none', service: null })
        const wrapper = await mountHome(getNext)
        expect(wrapper.text()).toContain('out of date')
        await wrapper.get('[data-test="retry"]').trigger('click')
        await flushPromises()
        expect(wrapper.text()).toContain('No service scheduled')
        expect(wrapper.text()).not.toContain('out of date')
    })
})
