import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useServerNow } from './useServerNow'

export type CountdownUnit = 'days' | 'hours' | 'minutes' | 'seconds'
export type CountdownPart = { unit: CountdownUnit, value: number }

/**
 * Splits a number of seconds into the units to show, largest first. Leading zero units are
 * dropped ("5 minutes, 3 seconds", not "0 days, 0 hours, ..."), but once a unit is shown every
 * smaller one is too, and seconds always are, so the countdown visibly ticks.
 */
export function countdownParts(totalSeconds: number): CountdownPart[] {
    const s = Math.max(0, Math.floor(totalSeconds))
    const all: CountdownPart[] = [
        { unit: 'days', value: Math.floor(s / 86400) },
        { unit: 'hours', value: Math.floor((s % 86400) / 3600) },
        { unit: 'minutes', value: Math.floor((s % 3600) / 60) },
        { unit: 'seconds', value: s % 60 },
    ]

    const first = all.findIndex((part) => part.value > 0)
    return first === -1 ? all.slice(3) : all.slice(Math.min(first, 3))
}

/**
 * Whole seconds until `to`, ticking once a second on the server's clock, never below zero.
 * Null without a target time. The timer stops with the component.
 */
export function useCountdown(to: MaybeRefOrGetter<string | null | undefined>) {
    const now = useServerNow()

    return computed(() => {
        const target = toValue(to)
        if(!target) return null

        return Math.max(0, Math.ceil((new Date(target).getTime() - now.value) / 1000))
    })
}
