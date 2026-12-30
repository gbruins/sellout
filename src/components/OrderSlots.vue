<script setup lang="ts">
import { computed } from 'vue'

// The pizza "slots" of an order as pills: `filled` of `max`, for the phone bar. Screen readers
// get one sentence instead of the pills.
const props = defineProps<{ filled: number, max: number }>()

const slots = computed(() => Array.from({ length: Math.max(0, props.max) }, (_, i) => i < props.filled))
</script>

<template>
    <div role="img" :aria-label="$t('yourOrder.slots', { n: Math.min(filled, max), max })" data-test="order-slots" class="flex gap-1.5">
        <span v-for="(isFilled, i) in slots" :key="i" data-test="slot" :data-filled="isFilled || undefined" class="h-2 w-5 rounded-full" :class="isFilled ? 'bg-primary' : 'bg-subtle'" />
    </div>
</template>
