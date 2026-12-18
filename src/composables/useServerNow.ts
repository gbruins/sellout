import { computed, shallowRef } from 'vue'
import { useIntervalFn } from '@vueuse/core'
import { useServiceStore } from '@/stores/service'

/**
 * The current time in ms on the server's clock (so a wrong device clock doesn't skew it),
 * ticking once a second. The timer stops with the component.
 */
export function useServerNow() {
    const service = useServiceStore()
    const now = shallowRef(Date.now())
    useIntervalFn(() => { now.value = Date.now() }, 1000)

    return computed(() => now.value + service.serverOffsetMs)
}
