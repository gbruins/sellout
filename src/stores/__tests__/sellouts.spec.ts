import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useSelloutsStore } from '../sellouts'
import { stubApi } from '@/test/stubApi'

const entry = { service_id: 's1', start_at: '2026-12-01T01:00:00Z', sold_out_after_seconds: 754 }

describe('sellouts store', () => {
    beforeEach(() => setActivePinia(createPinia()))

    it('loads the leaderboard entries', async () => {
        stubApi({ service: { getSellouts: async () => [entry] } })
        const store = useSelloutsStore()

        await store.load()

        expect(store.entries).toEqual([entry])
        expect(store.loaded).toBe(true)
        expect(store.error).toBe(false)
    })

    it('keeps what was shown when a reload fails, and still counts as loaded', async () => {
        const getSellouts = vi.fn<() => Promise<unknown>>().mockResolvedValueOnce([entry]).mockRejectedValueOnce(new Error('down'))
        stubApi({ service: { getSellouts } })
        const store = useSelloutsStore()

        await store.load()
        await store.load()

        expect(store.entries).toEqual([entry])
        expect(store.error).toBe(true)
        expect(store.loaded).toBe(true)
    })

    it('treats an empty response as no entries', async () => {
        stubApi({ service: { getSellouts: async () => null } })
        const store = useSelloutsStore()

        await store.load()

        expect(store.entries).toEqual([])
    })
})
