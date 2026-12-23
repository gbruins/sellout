// The storefront has no service worker. One used to receive Web Push opening alerts (now texts
// only), so browsers that turned those on still have it registered: unregister it on load, which
// also drops its push subscription. Safe to delete once old installs have had time to visit
// (spring 2027).
export function unregisterServiceWorkers(): void {
    if(typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
        return
    }

    navigator.serviceWorker.getRegistrations()
        .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
        .catch(() => {})
}
