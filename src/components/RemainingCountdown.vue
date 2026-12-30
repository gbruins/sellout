<script setup lang="ts">
import { useServicePhase } from '@/composables/useServicePhase'
import SegmentedRing from './SegmentedRing.vue'

// Tonight's batch as a segmented ring (one tick per pizza) with the count in the middle.
// Last call pulses pink; sold out dims the ring.
const { phase, remaining, total, style } = useServicePhase()
</script>

<template>
    <div v-if="phase" data-test="remaining-countdown" :data-phase="phase">
        <p class="sr-only" role="status" aria-live="polite">
            {{ phase === 'soldOut' ? $t('countdown.soldOutSr') : $t('countdown.remainingSr', remaining) }}
        </p>

        <SegmentedRing :value="remaining" :total="total" :tone="style.ring" class="size-28 min-[360px]:size-32 sm:size-[180px] lg:size-40 xl:size-[216px]">
            <span data-test="remaining" class="font-heading text-[46px] leading-[0.95] font-extrabold tracking-tight sm:text-[68px] lg:text-[60px] xl:text-[84px]" :class="phase === 'soldOut' ? 'text-[#6b72a8]' : 'text-foreground'">{{ remaining }}</span>
            <span class="mt-1 text-[11px] font-semibold text-muted-foreground sm:text-[13px] xl:mt-1.5 xl:text-[15px]">{{ phase === 'soldOut' ? $t('countdown.allClaimed') : $t('countdown.ofTotal', { n: total }) }}</span>
        </SegmentedRing>
    </div>
</template>
