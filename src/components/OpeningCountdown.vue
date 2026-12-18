<script setup lang="ts">
import { computed } from 'vue'
import { countdownParts, useCountdown } from '@/composables/useCountdown'

// "Opening in 20 hours, 15 minutes, 5 seconds" on the closed card, ticking every second on the
// server's clock. At zero it says "Opening now" until the service store reloads at the start
// time and the page switches to the menu.
//
// Each unit is a tile, 62px wide where there's room. On phones the box reaches into the card's
// side padding so four tiles (when days show) fit on one line from 360px up; narrower screens
// get slightly smaller labels and tile padding instead.
const props = defineProps<{ startAt: string }>()

const secondsLeft = useCountdown(() => props.startAt)
const parts = computed(() => countdownParts(secondsLeft.value ?? 0))
</script>

<template>
    <div data-test="opening-countdown" class="mt-6 rounded-2xl border border-white/7 bg-panel px-2 py-5 max-sm:-mx-4 sm:px-4">
        <template v-if="secondsLeft">
            <p class="text-xs font-bold uppercase tracking-[0.2em] text-primary">{{ $t('closed.openingIn') }}</p>
            <!-- role="timer" is not announced on every tick, so screen readers aren't flooded. The
                 sr-only space and commas keep it reading "20 hours, 15 minutes, 5 seconds". -->
            <p role="timer" aria-atomic="true" data-test="opening-countdown-time" class="mt-3 flex justify-center gap-1 text-foreground sm:gap-2">
                <template v-for="(part, i) in parts" :key="part.unit">
                    <span data-test="opening-countdown-part" class="flex shrink grow-0 basis-15.5 flex-col items-center rounded-md bg-track px-1.5 pt-2.5 pb-2 max-[359px]:px-0.5">
                        <span class="font-heading text-3xl leading-none font-extrabold tabular-nums sm:text-4xl">{{ part.value }}</span>
                        <span class="sr-only">{{ ' ' }}</span>
                        <span data-test="opening-countdown-label" class="mt-1.5 text-xs leading-none font-normal text-muted-foreground max-[359px]:text-[11px]">{{ $t(`closed.units.${part.unit}`, part.value) }}</span>
                    </span><span v-if="i < parts.length - 1" class="sr-only">, </span>
                </template>
            </p>
        </template>
        <p v-else data-test="opening-now" class="font-heading text-2xl font-extrabold text-primary">{{ $t('closed.openingNow') }}</p>
    </div>
</template>
