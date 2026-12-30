<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { RouterLink } from 'vue-router'
import { useIntersectionObserver } from '@vueuse/core'
import { ArrowRightIcon } from '@lucide/vue'
import { useCartStore } from '@/stores/cart'
import { useOrderLimits } from '@/composables/useOrderLimits'
import { useServicePhase } from '@/composables/useServicePhase'
import CartIndicator from './CartIndicator.vue'
import OrderPizzaTile from './OrderPizzaTile.vue'

// "Your order" beside the hero: one spot per pizza allowed, so the panel keeps its height as
// it fills. Other items (not capped) are one line linking to the cart.
// Deliberately no prices; the total is on the cart page and in Stripe.
const cart = useCartStore()
const { pizzaLines, otherLines, pizzaCount, maxPerOrder } = useOrderLimits()
const { phase } = useServicePhase()

const tiles = computed(() => pizzaLines.value.flatMap((line) =>
    Array.from({ length: line.qty }, (_, i) => ({ key: `${line.id}-${i}`, line }))))
const emptySpots = computed(() => Math.max(0, (maxPerOrder.value ?? 0) - tiles.value.length))
const otherCount = computed(() => otherLines.value.reduce((sum, line) => sum + line.qty, 0))

// Scrolled off the top, the panel leaves a pinned order button behind. Hidden panels (phones)
// have an all-zero box, so they never count as scrolled past.
const panel = useTemplateRef('panel')
const scrolledPast = ref(false)
useIntersectionObserver(panel, (entries) => {
    const entry = entries[entries.length - 1]
    if(entry) scrolledPast.value = !entry.isIntersecting && entry.boundingClientRect.bottom < 0
})
</script>

<template>
    <aside ref="panel" aria-labelledby="order-title" data-test="order-panel" class="flex flex-col gap-4 rounded-[22px] border border-white/9 bg-card p-5.5">
        <div class="flex items-baseline justify-between gap-3">
            <h2 id="order-title" class="text-[19px] font-bold">{{ $t('yourOrder.title') }}</h2>
            <span v-if="maxPerOrder" class="text-[13px] font-semibold text-muted-foreground">{{ $t('yourOrder.upTo', { n: maxPerOrder }) }}</span>
        </div>

        <ul
            v-if="tiles.length || emptySpots"
            data-test="order-slots"
            :aria-label="maxPerOrder ? $t('yourOrder.slots', { n: pizzaCount, max: maxPerOrder }) : $t('yourOrder.title')"
            class="grid grid-cols-4 gap-2.5"
        >
            <OrderPizzaTile v-for="tile in tiles" :key="tile.key" :line="tile.line" />
            <!-- pb-6 stands in for a tile's name, so filling a spot doesn't change the height -->
            <li v-for="n in emptySpots" :key="`empty-${n}`" data-test="slot" aria-hidden="true" class="pb-6">
                <div class="h-19 rounded-2xl border-2 border-dashed border-white/20" />
            </li>
        </ul>

        <RouterLink v-if="otherCount" to="/cart" data-test="order-other" class="text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-primary hover:underline">
            {{ $t('yourOrder.otherItems', otherCount) }}
        </RouterLink>

        <RouterLink
            v-if="cart.hasItems"
            to="/cart"
            data-test="checkout"
            class="flex min-h-13 items-center justify-center gap-2 rounded-2xl bg-primary text-base font-extrabold text-primary-foreground transition-colors hover:bg-primary/90"
        >
            {{ $t('yourOrder.checkout') }}
            <ArrowRightIcon class="size-[18px]" aria-hidden="true" />
        </RouterLink>
        <p v-else data-test="order-empty" class="flex min-h-13 items-center justify-center rounded-2xl bg-secondary px-3 text-center text-[15px] font-bold text-muted-foreground">
            {{ phase === 'soldOut' ? $t('yourOrder.emptySoldOut') : $t('yourOrder.empty') }}
        </p>

        <CartIndicator
            v-if="scrolledPast && cart.count > 0"
            class="fixed top-4 right-[max(1.5rem,calc((100vw-1200px)/2))] z-40 shadow-[0_10px_30px_rgb(5_6_30/0.6)]"
        />
    </aside>
</template>
