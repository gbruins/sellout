<script setup lang="ts">
import { MinusIcon, PizzaIcon } from '@lucide/vue'
import type { CartLineData } from '@/api'
import { useCartLineActions } from '@/composables/useCartLineActions'
import { useCartStore } from '@/stores/cart'

// One spot of the "Your order" panel: a single pizza (a line of 2 fills two tiles) with a
// remove-one button on its corner. No price.
const props = defineProps<{ line: CartLineData }>()

const cart = useCartStore()
const { minus } = useCartLineActions(() => props.line)
</script>

<template>
    <li class="min-w-0 text-center" data-test="slot" data-filled>
        <div class="relative flex h-19 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <PizzaIcon class="size-7" aria-hidden="true" />
            <!-- The ::after makes the tap area bigger than the visible circle -->
            <button
                v-if="!cart.locked"
                type="button"
                data-test="remove-one"
                class="absolute -top-2 -right-1.5 flex size-7 items-center justify-center rounded-full border-2 border-popover bg-foreground text-background transition-opacity after:absolute after:-inset-2 hover:opacity-85 disabled:opacity-60"
                :disabled="!!cart.busy"
                :aria-label="$t('yourOrder.removeOne', { title: line.product.title })"
                @click="minus"
            >
                <MinusIcon class="size-3.5" aria-hidden="true" />
            </button>
        </div>
        <p class="mt-1.5 truncate text-[13px] leading-[18px] font-semibold" :title="line.product.title">{{ line.product.title }}</p>
    </li>
</template>
