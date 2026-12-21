<script setup lang="ts">
import { computed } from 'vue'
import type { KitchenStatus } from '@/api'
import SegmentedRing from '@/components/SegmentedRing.vue'
import { waitRange } from '@/utils/waitRange'

// The wait estimate on the order-complete page (specs/009-wait-estimate): a three-stage ring
// (queued, in the oven, ready) with the minutes in the middle, and a line about the queue.
// Renders nothing when there's no status, or a queued order has no estimate (no pizzas).
const props = defineProps<{
    kitchenStatus: KitchenStatus | null
    ordersAhead: number
    waitMinutes: number | null
}>()

const STAGES: KitchenStatus[] = ['queued', 'in_progress', 'completed']

const stage = computed(() => (props.kitchenStatus ? STAGES.indexOf(props.kitchenStatus) + 1 : 0))
const range = computed(() => (props.waitMinutes === null ? null : waitRange(props.waitMinutes)))
const visible = computed(() => props.kitchenStatus === 'completed' || (stage.value > 0 && range.value !== null))
</script>

<template>
    <div v-if="visible" data-test="order-eta" :data-status="kitchenStatus" class="mx-auto mt-8 flex max-w-sm items-center gap-5 rounded-lg border border-border bg-card p-4 text-left">
        <SegmentedRing
            class="size-24"
            :value="stage"
            :total="STAGES.length"
            :tone="kitchenStatus === 'in_progress' ? 'urgent' : 'open'">
            <span v-if="range && kitchenStatus !== 'completed'" class="flex flex-col items-center leading-none">
                <span class="font-heading text-2xl font-extrabold text-foreground">{{ range.high }}</span>
                <span class="text-xs text-muted-foreground">{{ $t('order.eta.minutes') }}</span>
            </span>
        </SegmentedRing>

        <div class="min-w-0" role="status">
            <template v-if="kitchenStatus === 'completed'">
                <p class="font-heading text-lg font-semibold text-success">{{ $t('order.eta.ready') }}</p>
                <p class="mt-1 text-sm text-muted-foreground">{{ $t('order.eta.readyHint') }}</p>
            </template>

            <template v-else-if="kitchenStatus === 'in_progress'">
                <p class="font-heading text-lg font-semibold text-urgent">{{ $t('order.eta.oven') }}</p>
                <p v-if="range" data-test="eta-wait" class="mt-1 text-sm font-medium text-foreground">{{ $t('order.eta.wait', range) }}</p>
                <p class="mt-1 text-sm text-muted-foreground">{{ $t('order.eta.ovenHint') }}</p>
            </template>

            <template v-else-if="range">
                <p data-test="eta-wait" class="font-heading text-lg font-semibold text-foreground">{{ $t('order.eta.wait', range) }}</p>
                <p data-test="eta-ahead" class="mt-1 text-sm text-muted-foreground">{{ $t('order.eta.ahead', ordersAhead) }}</p>
            </template>
        </div>
    </div>
</template>
