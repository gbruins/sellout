<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRightIcon } from '@lucide/vue'
import { useCartStore } from '@/stores/cart'
import { useOrderLimits } from '@/composables/useOrderLimits'
import { useServicePhase } from '@/composables/useServicePhase'
import OrderLineItem from './OrderLineItem.vue'
import OrderSlots from './OrderSlots.vue'

// "Your order" beside the menu: pizzas (capped, shown as slots) then other items (not capped).
// Deliberately no prices; the total is on the cart page and in Stripe.
const cart = useCartStore()
const { pizzaLines, otherLines, pizzaCount, maxPerOrder } = useOrderLimits()
const { phase } = useServicePhase()

const canCheckout = computed(() => cart.hasItems)
</script>

<template>
    <aside aria-labelledby="order-title" data-test="order-panel" class="flex flex-col gap-4.5 rounded-[22px] border border-white/9 bg-card p-5.5">
        <h2 id="order-title" class="text-[19px] font-bold">{{ $t('yourOrder.title') }}</h2>

        <section aria-labelledby="order-pizza-title" class="flex flex-col gap-3">
            <div class="flex items-baseline justify-between gap-2">
                <h3 id="order-pizza-title" class="text-xs font-bold uppercase tracking-widest text-muted-foreground">{{ $t('yourOrder.pizza') }}</h3>
                <span v-if="maxPerOrder" class="text-xs font-semibold text-muted-foreground">{{ $t('yourOrder.upTo', { n: maxPerOrder }) }}</span>
            </div>

            <OrderSlots v-if="maxPerOrder" :filled="pizzaCount" :max="maxPerOrder" />

            <ul v-if="pizzaLines.length" class="flex flex-col gap-2.5">
                <OrderLineItem v-for="line in pizzaLines" :key="line.id" :line="line" />
            </ul>
            <p v-else data-test="order-empty" class="text-sm leading-relaxed text-muted-foreground">
                {{ phase === 'soldOut' ? $t('yourOrder.emptySoldOut') : $t('yourOrder.empty') }}
            </p>
        </section>

        <section v-if="otherLines.length" aria-labelledby="order-other-title" data-test="order-other" class="flex flex-col gap-2.5 border-t border-white/10 pt-4">
            <h3 id="order-other-title" class="text-xs font-bold uppercase tracking-widest text-muted-foreground">{{ $t('yourOrder.other') }}</h3>
            <ul class="flex flex-col gap-2.5">
                <OrderLineItem v-for="line in otherLines" :key="line.id" :line="line" />
            </ul>
        </section>

        <RouterLink
            v-if="canCheckout"
            to="/cart"
            data-test="checkout"
            class="flex min-h-13 items-center justify-center gap-2 rounded-2xl bg-primary text-base font-extrabold text-primary-foreground transition-colors hover:bg-primary/90"
        >
            {{ $t('yourOrder.checkout') }}
            <ArrowRightIcon class="size-[18px]" aria-hidden="true" />
        </RouterLink>
        <span v-else data-test="checkout" aria-disabled="true" class="flex min-h-13 items-center justify-center gap-2 rounded-2xl bg-secondary text-base font-extrabold text-muted-foreground">
            {{ $t('yourOrder.checkout') }}
            <ArrowRightIcon class="size-[18px]" aria-hidden="true" />
        </span>

        <p class="text-center text-xs leading-relaxed text-muted-foreground">{{ $t('pickup.only') }}</p>
    </aside>
</template>
