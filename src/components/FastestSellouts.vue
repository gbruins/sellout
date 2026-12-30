<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { TrophyIcon } from '@lucide/vue'
import { useServiceStore } from '@/stores/service'
import { useSelloutsStore } from '@/stores/sellouts'
import { useElapsed } from '@/composables/useElapsed'
import { useServicePhase } from '@/composables/useServicePhase'
import { formatShopShortDate } from '@/utils/shopTime'
import { Badge } from '@/components/ui/badge'
import LiveDot from './LiveDot.vue'
import LeaderboardRow from './LeaderboardRow.vue'

// "Fastest sellouts": the quickest nights to sell out, plus tonight's own clock. Tonight ticks
// while open, then shows its final time once every pizza has been paid for.
// Sits below the menu: one row of nights on wide screens, a list on phones.
const service = useServiceStore()
const sellouts = useSelloutsStore()
const { phase } = useServicePhase()

onMounted(() => {
    if(!sellouts.loaded) sellouts.load()
})

// Tonight's final time is in: the board may have a new entry
watch(() => service.service?.sold_out_after_seconds, (seconds, before) => {
    if(seconds != null && seconds !== before) sellouts.load()
})

// Tonight is shown in its own row, so it never appears twice
const rows = computed(() => sellouts.entries
    .filter((entry) => entry.service_id !== service.service?.id)
    .map((entry) => ({ ...entry, label: formatShopShortDate(entry.start_at, service.timezone) })))

const elapsed = useElapsed(() => service.service?.start_at)
const finalSeconds = computed(() => service.service?.sold_out_after_seconds ?? null)
// Live while pizzas are left; final once tonight's time is known; sold out but unpaid holds: no time
const tonight = computed(() => {
    if(!phase.value) return null
    if(finalSeconds.value !== null) return { variant: 'final' as const, seconds: finalSeconds.value }
    if(phase.value === 'soldOut') return null
    return { variant: 'live' as const, seconds: elapsed.value }
})

const visible = computed(() => rows.value.length > 0 || tonight.value !== null)
</script>

<template>
    <section
        v-if="visible"
        aria-labelledby="sellouts-title"
        data-test="fastest-sellouts"
        class="flex min-w-0 flex-col gap-3 rounded-[22px] border border-white/9 bg-card px-5 py-4.5"
    >
        <div class="flex items-center justify-between gap-2">
            <h2 id="sellouts-title" class="flex items-center gap-2 text-base font-bold">
                <TrophyIcon class="size-[18px] text-primary" aria-hidden="true" />
                {{ $t('sellouts.title') }}
            </h2>
            <span class="text-[11px] font-semibold text-muted-foreground">{{ $t('sellouts.caption') }}</span>
        </div>

        <div class="flex flex-col gap-2.5 xl:flex-row">
            <ol v-if="rows.length" class="flex flex-col gap-0.5 xl:flex-[4] xl:flex-row xl:gap-2.5">
                <li v-for="(row, i) in rows" :key="row.service_id" class="min-w-0 flex-1">
                    <LeaderboardRow :rank="i + 1" :label="row.label" :seconds="row.sold_out_after_seconds" :variant="i === 0 ? 'top' : 'default'" :class="{ 'xl:bg-panel': i > 0 }" />
                </li>
            </ol>

            <LeaderboardRow v-if="tonight" :label="$t('sellouts.tonight')" :seconds="tonight.seconds" :variant="tonight.variant" data-test="tonight" class="xl:flex-1">
                <template #lead>
                    <Badge :variant="tonight.variant === 'live' ? 'live' : 'subtle'" class="h-auto gap-1.5 px-2 py-1 text-[11px] font-extrabold tracking-wider uppercase">
                        <LiveDot v-if="tonight.variant === 'live'" tone="light" />
                        {{ tonight.variant === 'live' ? $t('sellouts.live') : $t('sellouts.final') }}
                    </Badge>
                </template>
            </LeaderboardRow>
        </div>
    </section>
</template>
