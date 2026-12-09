import { computed, shallowRef, toValue, type MaybeRefOrGetter } from 'vue'
import { useIntervalFn } from '@vueuse/core'
import { useServiceStore } from '@/stores/service'

/**
 * Whole seconds since `from`, ticking once a second, on the server's clock (so a wrong device
 * clock doesn't skew it). Null without a start time. The timer stops with the component.
 */
export function useElapsed(from: MaybeRefOrGetter<string | null | undefined>) {
    const service = useServiceStore()
    const now = shallowRef(Date.now())
    useIntervalFn(() => { now.value = Date.now() }, 1000)

    return computed(() => {
        const start = toValue(from)
        if(!start) return null

        const serverNow = now.value + service.serverOffsetMs
        return Math.max(0, Math.floor((serverNow - new Date(start).getTime()) / 1000))
    })
}
