import { computed } from 'vue'
import type { ServiceStatus } from '@/api'
import { useServiceStore } from '@/stores/service'

// At or below this many pizzas left, the storefront switches to its "Last call" look
export const LAST_CALL_THRESHOLD = 3

// The three moods of an ordering service. Null when no service is running (upcoming or none).
export type ServicePhase = 'open' | 'lastCall' | 'soldOut'

// How each phase is painted: the countdown ring's tone and the status pill's Badge variant
export const PHASE_STYLE = {
    open: { ring: 'open', badge: 'success' },
    lastCall: { ring: 'urgent', badge: 'urgent' },
    soldOut: { ring: 'muted', badge: 'subtle' },
} as const satisfies Record<ServicePhase, { ring: 'open' | 'urgent' | 'muted', badge: 'success' | 'urgent' | 'subtle' }>

export function phaseFor(status: ServiceStatus | null, remaining: number): ServicePhase | null {
    if(status === 'sold_out' || (status === 'open' && remaining <= 0)) return 'soldOut'
    if(status !== 'open') return null
    return remaining <= LAST_CALL_THRESHOLD ? 'lastCall' : 'open'
}

/** The current service's phase and its counts, derived in one place for every component. */
export function useServicePhase() {
    const service = useServiceStore()

    const phase = computed(() => phaseFor(service.status, service.remaining))
    const remaining = computed(() => Math.max(0, Math.floor(service.remaining)))
    // The batch size: the ring has one segment per pizza
    const total = computed(() => Math.max(service.total, remaining.value))
    const style = computed(() => PHASE_STYLE[phase.value ?? 'soldOut'])

    return { phase, remaining, total, style }
}
