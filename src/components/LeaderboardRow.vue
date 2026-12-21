<script setup lang="ts">
import { computed } from 'vue'
import { formatDuration } from '@/utils/duration'

// One leaderboard line: a leading marker (a rank circle, or the `lead` slot), a label, and a
// time (or the `trail` slot, e.g. an order count).
// `top` highlights first place; `live`/`final` are tonight's row while ticking / once sold out.
const props = withDefaults(defineProps<{
    label: string
    seconds?: number | null
    rank?: number
    variant?: 'default' | 'top' | 'live' | 'final'
}>(), { variant: 'default', seconds: null })

// Rank circles cycle through soft tints, like the reference's avatars
const RANK_TINTS = ['bg-primary text-primary-foreground', 'bg-[#e9e4ff] text-[#4a3ab8]', 'bg-[#ddf8f0] text-[#146b58]', 'bg-[#ffe6d6] text-[#8a3b12]']
const rankTint = computed(() => RANK_TINTS[((props.rank ?? 1) - 1) % RANK_TINTS.length])

const rowClass = computed(() => ({
    default: '',
    top: 'bg-primary/12',
    live: 'border border-urgent/45 bg-live/14',
    final: 'border border-white/25 bg-white/10',
})[props.variant])

const timeClass = computed(() => ({
    default: 'text-foreground',
    top: 'text-primary',
    live: 'text-urgent-soft',
    final: 'text-foreground',
})[props.variant])
</script>

<template>
    <div class="flex items-center gap-2.5 rounded-xl px-2.5 py-1.5" :class="rowClass" data-test="leaderboard-row" :data-variant="variant">
        <slot name="lead">
            <span
                v-if="rank"
                class="flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold"
                :class="rankTint"
                :aria-label="$t('sellouts.rankLabel', { n: rank })"
            >{{ rank }}</span>
        </slot>
        <span class="min-w-0 flex-1 truncate text-sm font-semibold">{{ label }}</span>
        <slot name="trail" :value-class="timeClass">
            <span v-if="seconds !== null" data-test="time" class="font-heading text-[17px] font-extrabold tabular-nums" :class="timeClass">{{ formatDuration(seconds) }}</span>
        </slot>
    </div>
</template>
