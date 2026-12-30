<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useServiceStore } from '@/stores/service'
import { useServicePhase } from '@/composables/useServicePhase'
import { formatShopRange, formatShopTime } from '@/utils/shopTime'
import PhoneSubscribeForm from './PhoneSubscribeForm.vue'
import PickupInfo from './PickupInfo.vue'
import RemainingCountdown from './RemainingCountdown.vue'

// The home page hero for a running service, in all three phases (open, last call, sold out):
// the countdown ring, the headline and one line of detail, straight on the page background.
// Kept this short on purpose, so the menu and "Your order" get the attention.
const service = useServiceStore()
const { t } = useI18n()
const { phase, remaining } = useServicePhase()

const closesAt = computed(() => (service.service ? formatShopTime(service.service.end_at, service.timezone) : null))

const subline = computed(() => {
    if(phase.value === 'soldOut') {
        const next = service.nextService
        if(!next) return t('hero.soldOut')
        const range = formatShopRange(next.start_at, next.end_at, service.timezone)
        return `${t('hero.soldOut')} ${t('hero.nextService', { date: range.date, times: range.times })}`
    }
    if(!closesAt.value) return null
    return phase.value === 'lastCall'
        ? t('hero.lastCallUntil', { n: remaining.value, time: closesAt.value })
        : t('hero.openUntil', { time: closesAt.value })
})

const highlightClass = { open: 'text-primary', lastCall: 'text-urgent-soft', soldOut: 'text-muted-foreground' } as const
</script>

<template>
    <!-- Phones: ring beside the headline, details below both. Wider: details under the headline. -->
    <section
        v-if="phase"
        aria-labelledby="hero-title"
        data-test="service-hero"
        class="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3.5 sm:gap-x-6 xl:gap-x-9"
    >
        <RemainingCountdown class="sm:row-span-2" />

        <i18n-t :keypath="`hero.title.${phase}`" tag="h1" id="hero-title" scope="global" class="font-heading text-[clamp(30px,9.7vw,38px)] leading-[1.02] font-extrabold tracking-tight text-heading-soft sm:self-end sm:text-[52px] lg:text-[44px] xl:text-[60px]">
            <template #highlight><span :class="highlightClass[phase]">{{ $t(`hero.highlight.${phase}`) }}</span></template>
        </i18n-t>

        <div class="flex flex-col gap-3 max-sm:col-span-2 sm:self-start">
            <p v-if="subline" data-test="hero-subline" class="text-base leading-relaxed text-foreground/85 xl:text-lg">{{ subline }}</p>

            <!-- From lg up the header shows this instead -->
            <PickupInfo inline class="lg:hidden" />

            <PhoneSubscribeForm v-if="phase === 'soldOut'" align="start" />
        </div>
    </section>
</template>
