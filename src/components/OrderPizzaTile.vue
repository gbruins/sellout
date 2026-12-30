<script setup lang="ts">
import { ref } from 'vue'
import { MinusIcon, PizzaIcon } from '@lucide/vue'
import type { CartLineData } from '@/api'
import { useCartLineActions } from '@/composables/useCartLineActions'
import { useCartStore } from '@/stores/cart'
import ProductImage from './ProductImage.vue'

// One spot of the "Your order" panel: a single pizza (a line of 2 fills two tiles) with a
// remove-one button on its corner. Shows the product's picture, or a pizza icon on yellow when
// there is none (or it fails to load). No price.
const props = defineProps<{ line: CartLineData }>()

const cart = useCartStore()
const { minus } = useCartLineActions(() => props.line)

const hasThumb = ref(!!props.line.product.image_thumb)
</script>

<template>
    <li class="min-w-0 text-center" data-test="slot" data-filled>
        <!-- Pictures can be transparent, so nothing yellow sits behind them -->
        <div class="relative flex h-19 items-center justify-center rounded-2xl" :class="hasThumb ? 'bg-white/7' : 'bg-primary text-primary-foreground'">
            <ProductImage
                variant="tile"
                :src="line.product.image_thumb"
                :alt="line.product.image_alt || line.product.title"
                @visible="hasThumb = $event"
            />
            <PizzaIcon v-if="!hasThumb" data-test="tile-icon" class="size-7" aria-hidden="true" />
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
