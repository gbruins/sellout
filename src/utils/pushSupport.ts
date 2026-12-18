// What this browser can do about push notifications. Kept apart from the store so tests can
// describe any phone or browser without touching the real globals.

export interface PushEnvironment {
    // Service workers, PushManager and the Notification API are all present
    pushSupported: boolean
    // iPhone or iPad (iPadOS reports itself as a Mac, so touch support tells them apart)
    ios: boolean
    // Opened from the home screen rather than in a browser tab
    standalone: boolean
}

export function detectPushEnvironment(win: Window = window): PushEnvironment {
    const nav = win.navigator
    const ios = /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1)
    const standalone = Boolean(win.matchMedia?.('(display-mode: standalone)').matches)
        || (nav as Navigator & { standalone?: boolean }).standalone === true

    return {
        pushSupported: 'serviceWorker' in nav && 'PushManager' in win && 'Notification' in win,
        ios,
        standalone,
    }
}

// The key the server gives out is URL-safe base64; PushManager.subscribe wants the raw bytes
export function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
    const padded = value + '='.repeat((4 - (value.length % 4)) % 4)
    const raw = atob(padded.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = new Uint8Array(new ArrayBuffer(raw.length))

    for(let i = 0; i < raw.length; i++) {
        bytes[i] = raw.charCodeAt(i)
    }

    return bytes
}
