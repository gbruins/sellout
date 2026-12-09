<script setup lang="ts">
import { computed } from 'vue'

// A ring of `total` segments, `value` of them lit from 12 o'clock clockwise. Purely visual
// (aria-hidden): the parent announces the number. Anything in the default slot is centered.
// Size it from the parent with a class (e.g. `size-[132px] sm:size-[200px]`); it scales.
const props = withDefaults(defineProps<{
    value: number
    total: number
    tone?: 'open' | 'urgent' | 'muted'
}>(), { tone: 'open' })

const RADIUS = 96
const STROKE = 18
const GAP = 3.2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

const segments = computed(() => Math.max(1, Math.round(props.total)))
const lit = computed(() => Math.min(segments.value, Math.max(0, Math.round(props.value))))
const segment = computed(() => CIRCUMFERENCE / segments.value)
// A single segment has no gaps: it is the whole ring
const gap = computed(() => (segments.value > 1 ? GAP : 0))
const dash = computed(() => Math.max(0.5, segment.value - gap.value))

const trackDash = computed(() => `${dash.value.toFixed(2)} ${gap.value}`)
// The lit run: one dash/gap pair per lit segment, then nothing for the rest of the circle
const fillDash = computed(() => {
    const pair = `${dash.value.toFixed(2)} ${gap.value}`
    return [...Array(lit.value).fill(pair), `0 ${Math.ceil(CIRCUMFERENCE)}`].join(' ')
})

const stroke = computed(() => ({ open: 'var(--primary)', urgent: 'var(--urgent)', muted: 'var(--subtle)' })[props.tone])
</script>

<template>
    <div class="relative shrink-0" data-test="segmented-ring" :data-lit="lit" :data-tone="tone">
        <svg class="size-full" viewBox="0 0 220 220" aria-hidden="true" :class="{ 'animate-ring-pulse': tone === 'urgent' }">
            <circle cx="110" cy="110" :r="RADIUS" fill="none" stroke="var(--track)" :stroke-width="STROKE" :stroke-dasharray="trackDash" transform="rotate(-90 110 110)" />
            <circle
                cx="110" cy="110" :r="RADIUS" fill="none"
                :stroke="stroke" :stroke-width="STROKE" :stroke-dasharray="fillDash"
                transform="rotate(-90 110 110)"
                class="transition-[stroke-dasharray,stroke] duration-700 ease-out motion-reduce:transition-none"
            />
        </svg>
        <div class="absolute inset-0 flex flex-col items-center justify-center">
            <slot />
        </div>
    </div>
</template>
