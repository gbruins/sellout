import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useServerNow } from './useServerNow'

/**
 * Whole seconds since `from`, ticking once a second, on the server's clock. Null without a
 * start time. The timer stops with the component.
 */
export function useElapsed(from: MaybeRefOrGetter<string | null | undefined>) {
    const now = useServerNow()

    return computed(() => {
        const start = toValue(from)
        if(!start) return null

        return Math.max(0, Math.floor((now.value - new Date(start).getTime()) / 1000))
    })
}
