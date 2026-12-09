import { ref } from 'vue'
import { defineStore } from 'pinia'
import { api, type SelloutEntry } from '@/api'

// The "Fastest sellouts" leaderboard. It only changes when a service sells out, so it is
// loaded once and reloaded when tonight's final time arrives (see FastestSellouts.vue).
export const useSelloutsStore = defineStore('sellouts', () => {
    const entries = ref<SelloutEntry[]>([])
    const loaded = ref(false)
    const error = ref(false)

    async function load() {
        try {
            entries.value = (await api.service.getSellouts()) ?? []
            error.value = false
        }
        catch {
            // Keep what was shown; the board is a nice-to-have, never a blocker
            error.value = true
        }
        finally {
            loaded.value = true
        }
    }

    return { entries, loaded, error, load }
})
