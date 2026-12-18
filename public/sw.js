// Sellout Pizza service worker: receives Web Push "we're open" alerts while the site is closed.
//
// Deliberately no fetch handler and no caching. The storefront is live (stock, open/closed), so a
// cached copy would only ever be wrong, and without a fetch handler a deploy can never be held
// back by a stale worker. Chrome no longer needs one for the site to be installable.
//
// The server sends JSON: { title, body, url, tag } (strawberry-server PushService.openingPushPayload).

self.addEventListener('install', () => {
    self.skipWaiting()
})

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim())
})

self.addEventListener('push', (event) => {
    let data = {}

    try {
        data = event.data ? event.data.json() : {}
    } catch {
        data = { body: event.data ? event.data.text() : '' }
    }

    // Browsers (Safari above all) require every push to show a notification
    event.waitUntil(
        self.registration.showNotification(data.title || 'Sellout Pizza', {
            body: data.body || '',
            icon: '/icon-192.png',
            badge: '/icon-192.png',
            tag: data.tag,
            renotify: Boolean(data.tag),
            data: { url: data.url || '/' },
        }),
    )
})

// Opens the site, or brings an open tab of it to the front
self.addEventListener('notificationclick', (event) => {
    event.notification.close()

    const target = new URL(event.notification.data?.url || '/', self.location.origin).href

    event.waitUntil((async () => {
        const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
        const open = windows.find((client) => new URL(client.url).origin === self.location.origin)

        if (open) {
            await open.focus()
            if (open.url !== target && 'navigate' in open) {
                await open.navigate(target)
            }
            return
        }

        await self.clients.openWindow(target)
    })())
})

// The browser replaced the subscription (keys rotated or expired): save the new one, and drop
// the old one so the server stops pushing to it. Uses the same store key as the page.
self.addEventListener('pushsubscriptionchange', (event) => {
    event.waitUntil((async () => {
        const config = await readConfig()
        if (!config) return

        const newSubscription = event.newSubscription
            || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: config.publicKey })

        await fetch(`${config.apiBase}push/subscriptions`, {
            method: 'POST',
            headers: config.headers,
            body: JSON.stringify(newSubscription.toJSON()),
        })

        if (event.oldSubscription) {
            await fetch(`${config.apiBase}push/unsubscribe`, {
                method: 'POST',
                headers: config.headers,
                body: JSON.stringify({ endpoint: event.oldSubscription.endpoint }),
            })
        }
    })().catch(() => {}))
})

// The page posts its API base, auth header and VAPID key here when it subscribes, because a
// worker can't read the page's build-time settings. Kept in the Cache API (a worker has no
// localStorage).
const CONFIG_CACHE = 'sellout-push-config'
const CONFIG_URL = '/__push-config'

self.addEventListener('message', (event) => {
    if (event.data?.type !== 'push-config') return

    event.waitUntil((async () => {
        const cache = await caches.open(CONFIG_CACHE)
        await cache.put(CONFIG_URL, new Response(JSON.stringify(event.data.config)))
    })())
})

async function readConfig() {
    const cache = await caches.open(CONFIG_CACHE)
    const response = await cache.match(CONFIG_URL)
    return response ? response.json() : null
}
