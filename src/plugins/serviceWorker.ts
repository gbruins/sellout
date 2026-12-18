// public/sw.js receives push notifications. Registering it on every load (main.ts) lets the
// browser pick up a changed worker; the push store reuses the same registration.
let registration: Promise<ServiceWorkerRegistration> | null = null

export function registerServiceWorker(): Promise<ServiceWorkerRegistration> | null {
    if(typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
        return null
    }

    registration ??= navigator.serviceWorker.register('/sw.js', { scope: '/' })

    // Not worth surfacing: without a worker the push button simply reports the failure itself
    registration.catch(() => { registration = null })

    return registration
}
