<script setup lang="ts">
import { computed } from 'vue'
import { PizzaIcon } from '@lucide/vue'

// The pizza "slots" of an order: `filled` of `max`. `md` is the panel's square tiles, `sm`
// the phone bar's pills. Screen readers get one sentence instead of the tiles.
const props = withDefaults(defineProps<{ filled: number, max: number, size?: 'md' | 'sm' }>(), { size: 'md' })

const slots = computed(() => Array.from({ length: Math.max(0, props.max) }, (_, i) => i < props.filled))
</script>

<template>
    <div
        role="img"
        :aria-label="$t('yourOrder.slots', { n: Math.min(filled, max), max })"
        data-test="order-slots"
        :class="size === 'md' ? 'grid grid-cols-4 gap-2.5' : 'flex gap-1.5'"
    >
        <template v-for="(isFilled, i) in slots" :key="i">
            <span
                v-if="size === 'md'"
                data-test="slot"
                :data-filled="isFilled || undefined"
                class="flex aspect-square items-center justify-center rounded-2xl"
                :class="isFilled ? 'bg-primary text-primary-foreground' : 'border-2 border-dashed border-white/20'"
            >
                <PizzaIcon v-if="isFilled" class="size-6" aria-hidden="true" />
            </span>
            <span v-else data-test="slot" :data-filled="isFilled || undefined" class="h-2 w-5 rounded-full" :class="isFilled ? 'bg-primary' : 'bg-subtle'" />
        </template>
    </div>
</template>
