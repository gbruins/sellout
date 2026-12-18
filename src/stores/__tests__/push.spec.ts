import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubApi } from '@/test/stubApi'
import type { PushEnvironment } from '@/utils/pushSupport'

type FakeSubscription = { endpoint: string, toJSON: () => PushSubscriptionJSON, unsubscribe?: () => Promise<boolean> }
type ApiSubscribe = (subscription: PushSubscriptionJSON) => Promise<unknown>
type ApiUnsubscribe = (endpoint: string) => Promise<unknown>

const pushManager = {
    getSubscription: vi.fn<() => Promise<FakeSubscription | null>>(),
    subscribe: vi.fn<(options: PushSubscriptionOptionsInit) => Promise<FakeSubscription>>(),
}

vi.mock('@/plugins/serviceWorker', () => ({
    registerServiceWorker: () => Promise.resolve({ pushManager, active: { postMessage: vi.fn<(message: unknown) => void>() } }),
}))

const { usePushStore } = await import('../push')

const DESKTOP: PushEnvironment = { pushSupported: true, ios: false, standalone: false }
const IPHONE_TAB: PushEnvironment = { pushSupported: false, ios: true, standalone: false }
const IPHONE_HOME_SCREEN: PushEnvironment = { pushSupported: true, ios: true, standalone: true }

// A 32-byte URL-safe base64 key, like the server's VAPID public key
const PUBLIC_KEY = 'BPd0Fz4RkS7aQcNfqRkLz7hn0cE8mXyJ0p9Wb3Yt1-_A'

function fakeSubscription(endpoint = 'https://push.example.com/abc') {
    return {
        endpoint,
        toJSON: () => ({ endpoint, keys: { p256dh: 'p', auth: 'a' } }),
        unsubscribe: vi.fn<() => Promise<boolean>>().mockResolvedValue(true),
    }
}

function setPermission(permission: NotificationPermission, afterRequest: NotificationPermission = permission) {
    const notification = { permission, requestPermission: vi.fn<() => Promise<NotificationPermission>>().mockResolvedValue(afterRequest) }
    vi.stubGlobal('Notification', notification)
    return notification
}

describe('push store', () => {
    beforeEach(() => {
        setActivePinia(createPinia())
        pushManager.getSubscription.mockReset().mockResolvedValue(null)
        pushManager.subscribe.mockReset()
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('asks an iPhone in a Safari tab to add the site to the home screen, without calling the server', async () => {
        const publicKey = vi.fn<() => Promise<string>>()
        stubApi({ push: { publicKey } })
        const store = usePushStore()

        await store.init(IPHONE_TAB)

        expect(store.status).toBe('needsInstall')
        expect(publicKey).not.toHaveBeenCalled()
    })

    it('offers notifications once the iPhone app is opened from the home screen', async () => {
        setPermission('default')
        stubApi({ push: { publicKey: async () => PUBLIC_KEY } })
        const store = usePushStore()

        await store.init(IPHONE_HOME_SCREEN)

        expect(store.status).toBe('ready')
    })

    it('hides the control in a browser without push', async () => {
        const store = usePushStore()

        await store.init({ pushSupported: false, ios: false, standalone: false })

        expect(store.status).toBe('unsupported')
    })

    it('hides the control when the server has no push key', async () => {
        setPermission('default')
        stubApi({ push: { publicKey: async () => { throw { response: { status: 503 } } } } })
        const store = usePushStore()

        await store.init(DESKTOP)

        expect(store.status).toBe('unavailable')
    })

    it('reports a blocked site', async () => {
        setPermission('denied')
        stubApi({ push: { publicKey: async () => PUBLIC_KEY } })
        const store = usePushStore()

        await store.init(DESKTOP)

        expect(store.status).toBe('denied')
    })

    it('enables: asks permission, subscribes with the server key and saves the subscription', async () => {
        const notification = setPermission('default', 'granted')
        const subscription = fakeSubscription()
        pushManager.subscribe.mockResolvedValue(subscription)
        const subscribe = vi.fn<ApiSubscribe>().mockResolvedValue({ subscribed: true })
        stubApi({ push: { publicKey: async () => PUBLIC_KEY, subscribe } })
        const store = usePushStore()
        await store.init(DESKTOP)

        await store.enable()

        expect(notification.requestPermission).toHaveBeenCalled()
        const options = pushManager.subscribe.mock.calls[0]![0]
        expect(options.userVisibleOnly).toBe(true)
        expect(options.applicationServerKey).toBeInstanceOf(Uint8Array)
        expect(subscribe).toHaveBeenCalledWith({ endpoint: 'https://push.example.com/abc', keys: { p256dh: 'p', auth: 'a' } })
        expect(store.status).toBe('subscribed')
        expect(store.error).toBe(false)
    })

    it('stays unsubscribed and saves nothing when the customer declines the prompt', async () => {
        setPermission('default', 'denied')
        const subscribe = vi.fn<ApiSubscribe>()
        stubApi({ push: { publicKey: async () => PUBLIC_KEY, subscribe } })
        const store = usePushStore()
        await store.init(DESKTOP)

        await store.enable()

        expect(pushManager.subscribe).not.toHaveBeenCalled()
        expect(subscribe).not.toHaveBeenCalled()
        expect(store.status).toBe('denied')
    })

    it('shows an error when the server refuses the subscription', async () => {
        setPermission('default', 'granted')
        pushManager.subscribe.mockResolvedValue(fakeSubscription())
        stubApi({ push: { publicKey: async () => PUBLIC_KEY, subscribe: async () => { throw new Error('500') } } })
        const store = usePushStore()
        await store.init(DESKTOP)

        await store.enable()

        expect(store.error).toBe(true)
        expect(store.status).toBe('ready')
    })

    it('recognises an existing subscription on load and re-saves it', async () => {
        setPermission('granted')
        pushManager.getSubscription.mockResolvedValue(fakeSubscription())
        const subscribe = vi.fn<ApiSubscribe>().mockResolvedValue({})
        stubApi({ push: { publicKey: async () => PUBLIC_KEY, subscribe } })
        const store = usePushStore()

        await store.init(DESKTOP)

        expect(store.status).toBe('subscribed')
        expect(subscribe).toHaveBeenCalledTimes(1)
    })

    it('turns off: removes the server copy and unsubscribes the browser', async () => {
        setPermission('granted')
        const subscription = fakeSubscription()
        pushManager.getSubscription.mockResolvedValue(subscription)
        const unsubscribe = vi.fn<ApiUnsubscribe>().mockResolvedValue({})
        stubApi({ push: { publicKey: async () => PUBLIC_KEY, subscribe: async () => ({}), unsubscribe } })
        const store = usePushStore()
        await store.init(DESKTOP)

        await store.disable()

        expect(unsubscribe).toHaveBeenCalledWith('https://push.example.com/abc')
        expect(subscription.unsubscribe).toHaveBeenCalled()
        expect(store.status).toBe('ready')
    })
})
