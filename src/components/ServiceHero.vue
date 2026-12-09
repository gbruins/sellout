<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ClockIcon } from '@lucide/vue'
import { useServiceStore } from '@/stores/service'
import { useServicePhase } from '@/composables/useServicePhase'
import { formatShopRange, formatShopTime } from '@/utils/shopTime'
import { Badge } from '@/components/ui/badge'
import PickupInfo from './PickupInfo.vue'
import RemainingCountdown from './RemainingCountdown.vue'
import StepList from './StepList.vue'

// The home page hero for a running service, in all three phases (open, last call, sold out).
// The countdown sits on the left; status, headline, pickup and the steps on the right.
const service = useServiceStore()
const { t } = useI18n()
const { phase, remaining, style } = useServicePhase()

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

const statusKey = { open: 'status.open', lastCall: 'status.lastCall', soldOut: 'status.soldOut' } as const
const highlightClass = { open: 'text-primary', lastCall: 'text-urgent-soft', soldOut: 'text-muted-foreground' } as const

const steps = computed(() => {
    const max = service.service?.max_per_order
    return [max ? t('steps.claim', { n: max }) : t('steps.claimAny'), t('steps.pay'), t('steps.grab')]
})
</script>

<template>
    <section
        v-if="phase"
        aria-labelledby="hero-title"
        data-test="service-hero"
        class="flex min-w-0 flex-[999_1_640px] flex-col gap-6 rounded-[28px] border border-white/9 bg-card p-5 shadow-[0_30px_80px_rgb(5_6_30/0.45)] md:flex-row md:items-center md:gap-8 sm:p-7"
    >
        <RemainingCountdown />

        <div class="flex min-w-0 flex-1 flex-col gap-5">
            <div class="flex flex-wrap items-center justify-between gap-3">
                <Badge :variant="style.badge" data-test="hero-status" class="h-auto gap-2 rounded-lg px-3 py-1.5 text-xs font-bold tracking-wider uppercase">
                    <span class="size-2 rounded-full bg-current" aria-hidden="true" />
                    {{ $t(statusKey[phase]) }}
                </Badge>
                <span v-if="closesAt && phase !== 'soldOut'" class="inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground">
                    <ClockIcon class="size-[15px]" aria-hidden="true" />
                    {{ $t('hero.closesAt', { time: closesAt }) }}
                </span>
            </div>

            <div>
                <i18n-t :keypath="`hero.title.${phase}`" tag="h1" id="hero-title" scope="global" class="font-heading text-[40px] leading-[1.02] font-extrabold tracking-tight text-heading-soft sm:text-[52px]">
                    <template #highlight><span :class="highlightClass[phase]">{{ $t(`hero.highlight.${phase}`) }}</span></template>
                </i18n-t>
                <p v-if="subline" data-test="hero-subline" class="mt-2.5 text-base leading-relaxed text-foreground/85">{{ subline }}</p>
            </div>

            <PickupInfo compact />

            <StepList v-if="phase !== 'soldOut'" :steps="steps" :label="$t('steps.label')" />
        </div>
    </section>
</template>
