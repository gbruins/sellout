import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubApi } from '@/test/stubApi'
import type { PushEnvironment } from '@/utils/pushSupport'

type FakeSubscription = { endpoint: string, toJSON: () => PushSubscriptionJSON, unsubscribe?: () => Promise<boolean> }
type ApiSubscribe = (subscription: PushSubscriptionJSON) => Promise<unknown>

const pushManager = {
    getSubscription: vi.fn<() => Promise<FakeSubscription | null>>(),
    subscribe: vi.fn<(options: PushSubscriptionOptionsInit) => Promise<FakeSubscription>>(),
}

vi.mock('@/plugins/serviceWorker', () => ({
    registerServiceWorker: () => Promise.resolve({ pushManager, active: { postMessage: vi.fn<(message: unknown) => void>() } }),
}))

const { default: PushOptIn } = await import('../PushOptIn.vue')
const { usePushStore } = await import('@/stores/push')

const PUBLIC_KEY = 'BPd0Fz4RkS7aQcNfqRkLz7hn0cE8mXyJ0p9Wb3Yt1-_A'

// The store runs init once; doing it here first fixes which phone/browser the component sees
async function mountIn(env: PushEnvironment, permission: NotificationPermission = 'default') {
    const pinia = createPinia()
    setActivePinia(pinia)
    vi.stubGlobal('Notification', { permission, requestPermission: vi.fn<() => Promise<NotificationPermission>>().mockResolvedValue('granted') })
    await usePushStore().init(env)

    const wrapper = mount(PushOptIn, { global: { plugins: [pinia] } })
    await flushPromises()
    return wrapper
}

describe('PushOptIn', () => {
    beforeEach(() => {
        pushManager.getSubscription.mockReset().mockResolvedValue(null)
        pushManager.subscribe.mockReset()
        stubApi({ push: { publicKey: async () => PUBLIC_KEY } })
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('walks an iPhone in Safari through Add to Home Screen instead of offering a button', async () => {
        const wrapper = await mountIn({ pushSupported: false, ios: true, standalone: false })

        const install = wrapper.get('[data-test="push-install"]')
        expect(install.text()).toContain('Add to Home Screen')
        expect(install.text()).toContain('Tap the Share button')
        expect(install.find('[aria-label="Share"]').exists()).toBe(true)
        expect(wrapper.find('[data-test="push-enable"]').exists()).toBe(false)
    })

    it('offers the button where push works, and shows the on state after enabling', async () => {
        const endpoint = 'https://push.example.com/abc'
        pushManager.subscribe.mockResolvedValue({ endpoint, toJSON: () => ({ endpoint, keys: { p256dh: 'p', auth: 'a' } }) })
        const subscribe = vi.fn<ApiSubscribe>().mockResolvedValue({})
        stubApi({ push: { publicKey: async () => PUBLIC_KEY, subscribe } })
        const wrapper = await mountIn({ pushSupported: true, ios: true, standalone: true })

        await wrapper.get('[data-test="push-enable"]').trigger('click')
        await flushPromises()

        expect(subscribe).toHaveBeenCalled()
        expect(wrapper.get('[data-test="push-subscribed"]').text()).toContain('Notifications are on')
        expect(wrapper.find('[data-test="push-disable"]').exists()).toBe(true)
    })

    it('explains a blocked site', async () => {
        const wrapper = await mountIn({ pushSupported: true, ios: false, standalone: false }, 'denied')

        expect(wrapper.get('[data-test="push-denied"]').text()).toContain('blocked')
    })

    it('renders nothing where push cannot work', async () => {
        const wrapper = await mountIn({ pushSupported: false, ios: false, standalone: false })

        expect(wrapper.text()).toBe('')
    })
})
