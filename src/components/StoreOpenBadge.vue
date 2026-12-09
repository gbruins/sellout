<script setup lang="ts">
import { computed } from 'vue'
import { useServiceStore } from '@/stores/service'
import { Badge } from '@/components/ui/badge'
import LiveDot from './LiveDot.vue'

const service = useServiceStore()

// Before the first response the status is unknown — never show "Closed" for that
const state = computed(() => {
    if(service.status === null) return 'checking'
    if(service.status === 'open') return 'live'
    if(service.status === 'sold_out') return 'soldOut'
    return 'closed'
})
</script>

<template>
    <Badge
        data-test="store-badge"
        :variant="state === 'live' ? 'live' : 'subtle'"
        class="h-6 shrink-0 gap-1.5 rounded-full px-2.5 py-0 text-xs font-bold"
    >
        <LiveDot v-if="state === 'live'" tone="light" />
        <span v-else class="size-1.5 rounded-full bg-muted-foreground" :class="{ 'animate-pulse': state === 'checking' }" aria-hidden="true" />
        {{ $t(`status.${state}`) }}
    </Badge>
</template>
