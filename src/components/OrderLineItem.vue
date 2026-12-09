<script setup lang="ts">
import { MinusIcon } from '@lucide/vue'
import type { CartLineData } from '@/api'
import { useCartLineActions } from '@/composables/useCartLineActions'
import { useCartStore } from '@/stores/cart'

// One line of the "Your order" panel: name, quantity and a remove-one button. No price.
const props = defineProps<{ line: CartLineData }>()

const cart = useCartStore()
const { minus } = useCartLineActions(() => props.line)
</script>

<template>
    <li class="flex items-center gap-2.5 text-[15px]" data-test="order-line">
        <span class="min-w-0 flex-1 truncate font-semibold">{{ line.product.title }}</span>
        <span class="rounded-full bg-white/8 px-2.5 py-0.5 text-[13px] font-extrabold" data-test="qty">{{ $t('yourOrder.qty', { n: line.qty }) }}</span>
        <button
            v-if="!cart.locked"
            type="button"
            data-test="remove-one"
            class="flex size-9 items-center justify-center rounded-lg border border-white/12 text-foreground/85 transition-colors hover:border-primary hover:text-primary disabled:opacity-40"
            :disabled="!!cart.busy"
            :aria-label="$t('yourOrder.removeOne', { title: line.product.title })"
            @click="minus"
        >
            <MinusIcon class="size-3.5" aria-hidden="true" />
        </button>
    </li>
</template>
