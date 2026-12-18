import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { api, errorStatus } from '@/api'
import { authHeader } from '@/api/client'
import { registerServiceWorker } from '@/plugins/serviceWorker'
import { detectPushEnvironment, urlBase64ToUint8Array, type PushEnvironment } from '@/utils/pushSupport'

// What the "notify me when we open" control should show:
//   needsInstall  iPhone/iPad in a browser tab: iOS only allows push from the home-screen app
//   unsupported   this browser can't do Web Push (hide the control)
//   unavailable   push isn't configured on the server, or the check failed (hide the control)
//   denied        the customer blocked notifications for this site
//   ready         can ask
//   subscribed    this browser gets the alerts
export type PushStatus = 'checking' | 'needsInstall' | 'unsupported' | 'unavailable' | 'denied' | 'ready' | 'subscribed'

export const usePushStore = defineStore('push', () => {
    const environment = ref<PushEnvironment | null>(null)
    const permission = ref<NotificationPermission>('default')
    const publicKey = ref<string | null>(null)
    const unavailable = ref(false)
    const subscribed = ref(false)
    const checked = ref(false)

    const loading = ref(false)
    const error = ref(false)

    const status = computed<PushStatus>(() => {
        const env = environment.value

        if(!env) return 'checking'
        // Checked before support: Safari in a tab has no PushManager at all, but installing fixes that
        if(env.ios && !env.standalone) return 'needsInstall'
        if(!env.pushSupported) return 'unsupported'
        if(!checked.value) return 'checking'
        if(unavailable.value) return 'unavailable'
        if(subscribed.value) return 'subscribed'
        if(permission.value === 'denied') return 'denied'
        return 'ready'
    })

    let initPromise: Promise<void> | null = null

    // Safe to call from every component that shows the control: runs once
    function init(env: PushEnvironment = detectPushEnvironment()) {
        initPromise ??= check(env)
        return initPromise
    }

    async function check(env: PushEnvironment) {
        environment.value = env

        if(!env.pushSupported || (env.ios && !env.standalone)) {
            return
        }

        permission.value = Notification.permission

        try {
            // Fetched now, not on the tap: Safari only shows the permission prompt when it is
            // asked for straight from the click, with no network wait in between
            publicKey.value = await api.push.publicKey()

            const existing = await currentSubscription()

            if(existing && permission.value === 'granted') {
                subscribed.value = true
                // Quietly re-save it: the server may have dropped it, or the keys may have changed
                api.push.subscribe(existing.toJSON()).catch(() => {})
                shareConfigWithWorker()
            }
        } catch(err) {
            // 503 = not configured here; anything else, there's no point offering a broken button
            unavailable.value = true
            if(errorStatus(err) !== 503) {
                console.warn('Push notifications unavailable', err)
            }
        } finally {
            checked.value = true
        }
    }

    async function enable() {
        if(status.value !== 'ready' || !publicKey.value) {
            return
        }

        loading.value = true
        error.value = false

        try {
            permission.value = await Notification.requestPermission()

            if(permission.value !== 'granted') {
                return
            }

            const registration = await registerServiceWorker()
            if(!registration) throw new Error('Service worker unavailable')

            const subscription = (await registration.pushManager.getSubscription())
                ?? await registration.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: urlBase64ToUint8Array(publicKey.value),
                })

            await api.push.subscribe(subscription.toJSON())
            subscribed.value = true
            shareConfigWithWorker()
        } catch {
            error.value = true
        } finally {
            loading.value = false
        }
    }

    async function disable() {
        loading.value = true
        error.value = false

        try {
            const subscription = await currentSubscription()

            if(subscription) {
                // The server copy goes first, while the endpoint is still known; if that call
                // fails the push service will answer 410 next time and the server drops it then
                await api.push.unsubscribe(subscription.endpoint).catch(() => {})
                await subscription.unsubscribe()
            }

            subscribed.value = false
        } catch {
            error.value = true
        } finally {
            loading.value = false
        }
    }

    async function currentSubscription() {
        const registration = await registerServiceWorker()
        return registration ? registration.pushManager.getSubscription() : null
    }

    // public/sw.js needs these to re-save a subscription the browser replaces on its own
    // (pushsubscriptionchange), and it can't read the page's build-time settings
    async function shareConfigWithWorker() {
        const registration = await registerServiceWorker()
        const base = import.meta.env.VITE_API_BASE_URL ?? ''

        registration?.active?.postMessage({
            type: 'push-config',
            config: {
                apiBase: base.endsWith('/') ? base : `${base}/`,
                headers: { 'Content-Type': 'application/json', ...authHeader() },
                publicKey: publicKey.value,
            },
        })
    }

    return { status, loading, error, init, enable, disable }
})
