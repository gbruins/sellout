import { describe, expect, it } from 'vitest'
import { detectPushEnvironment, urlBase64ToUint8Array } from '../pushSupport'

function fakeWindow({ userAgent = '', platform = '', maxTouchPoints = 0, standaloneQuery = false, navStandalone = undefined as boolean | undefined, push = true } = {}) {
    const navigator: Record<string, unknown> = { userAgent, platform, maxTouchPoints, standalone: navStandalone }
    if(push) navigator.serviceWorker = {}

    const win: Record<string, unknown> = {
        navigator,
        matchMedia: (query: string) => ({ matches: query === '(display-mode: standalone)' && standaloneQuery }),
    }
    if(push) {
        win.PushManager = function PushManager() {}
        win.Notification = function Notification() {}
    }

    return win as unknown as Window
}

const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1'
const MAC_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15'

describe('detectPushEnvironment', () => {
    it('sees an iPhone Safari tab: iOS, not standalone, no push', () => {
        expect(detectPushEnvironment(fakeWindow({ userAgent: IPHONE_UA, push: false }))).toEqual({ pushSupported: false, ios: true, standalone: false })
    })

    it('sees the iPhone home-screen app as standalone', () => {
        expect(detectPushEnvironment(fakeWindow({ userAgent: IPHONE_UA, navStandalone: true }))).toEqual({ pushSupported: true, ios: true, standalone: true })
    })

    it('tells an iPad (which reports itself as a Mac) from a real Mac by touch support', () => {
        expect(detectPushEnvironment(fakeWindow({ userAgent: MAC_UA, platform: 'MacIntel', maxTouchPoints: 5 })).ios).toBe(true)
        expect(detectPushEnvironment(fakeWindow({ userAgent: MAC_UA, platform: 'MacIntel', maxTouchPoints: 0 })).ios).toBe(false)
    })

    it('reads display-mode: standalone for installed apps elsewhere', () => {
        expect(detectPushEnvironment(fakeWindow({ standaloneQuery: true })).standalone).toBe(true)
    })
})

describe('urlBase64ToUint8Array', () => {
    it('decodes URL-safe base64 without padding', () => {
        expect(Array.from(urlBase64ToUint8Array('-_8'))).toEqual([0xfb, 0xff])
        expect(Array.from(urlBase64ToUint8Array('AQID'))).toEqual([1, 2, 3])
    })
})
