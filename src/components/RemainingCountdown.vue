<script setup lang="ts">
import { useServicePhase } from '@/composables/useServicePhase'
import SegmentedRing from './SegmentedRing.vue'
import PushOptIn from './PushOptIn.vue'
import PhoneSubscribeForm from './PhoneSubscribeForm.vue'

// "Tonight's batch": the segmented ring (one tick per pizza) with the count in the middle.
// Last call pulses pink; sold out dims the ring and offers the opening alerts (push, then text) instead.
// Phones get a compact row (small ring beside its label); wider screens a centered column.
const { phase, remaining, total, style } = useServicePhase()

const labelClass = {
    open: 'text-primary',
    lastCall: 'text-urgent-soft',
    soldOut: 'text-muted-foreground',
} as const
</script>

<template>
    <div
        v-if="phase"
        data-test="remaining-countdown"
        :data-phase="phase"
        class="grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1 rounded-2xl border border-white/7 bg-panel p-4 md:flex md:w-[280px] md:shrink-0 md:flex-col md:gap-3 md:p-5"
    >
        <p class="col-start-2 row-start-1 self-end text-xs md:self-center font-bold uppercase tracking-[0.2em] text-muted-foreground">{{ $t('countdown.heading') }}</p>

        <p class="sr-only" role="status" aria-live="polite">
            {{ phase === 'soldOut' ? $t('countdown.soldOutSr') : $t('countdown.remainingSr', remaining) }}
        </p>

        <SegmentedRing :value="remaining" :total="total" :tone="style.ring" class="col-start-1 row-span-2 row-start-1 size-[132px] md:size-[200px]">
            <span data-test="remaining" class="font-heading text-[46px] leading-[0.95] font-extrabold tracking-tight md:text-[76px]" :class="phase === 'soldOut' ? 'text-[#6b72a8]' : 'text-foreground'">{{ remaining }}</span>
            <span class="mt-1 text-[11px] font-semibold text-muted-foreground md:mt-1.5 md:text-[13px]">{{ phase === 'soldOut' ? $t('countdown.allClaimed') : $t('countdown.ofTotal', { n: total }) }}</span>
        </SegmentedRing>

        <p class="col-start-2 row-start-2 self-start text-[15px] font-bold md:self-center md:text-center" :class="labelClass[phase]" aria-hidden="true">{{ $t(`countdown.label.${phase}`) }}</p>

        <div v-if="phase === 'soldOut'" data-test="sold-out-alerts" class="col-span-2 mt-3 flex w-full flex-col gap-5 text-center md:mt-0">
            <PushOptIn />
            <PhoneSubscribeForm layout="stacked" />
        </div>
    </div>
</template>
