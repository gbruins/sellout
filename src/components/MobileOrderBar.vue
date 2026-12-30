<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRightIcon } from '@lucide/vue'
import { useCartStore } from '@/stores/cart'
import { useOrderLimits } from '@/composables/useOrderLimits'
import CountBadge from './CountBadge.vue'
import OrderSlots from './OrderSlots.vue'

// The phone version of "Your order": pinned to the bottom once something is in the order,
// where the side panel doesn't fit. No price, like the panel.
const cart = useCartStore()
const { pizzaCount, maxPerOrder, otherLines } = useOrderLimits()

// "2 of 4" says it all for an order of pizzas only; with other items, show the total count
const pizzasOnly = computed(() => !!maxPerOrder.value && !otherLines.value.length)
</script>

<template>
    <Transition
        enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
        enter-from-class="translate-y-full opacity-0"
        leave-active-class="transition duration-150 ease-in motion-reduce:transition-none"
        leave-to-class="translate-y-full opacity-0"
    >
        <div v-if="cart.count > 0" class="fixed inset-x-3 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 lg:hidden" data-test="mobile-order-bar">
            <div class="flex items-center gap-3 rounded-[20px] border border-white/12 bg-[#232a66] py-2.5 pr-2.5 pl-4 shadow-[0_16px_40px_rgb(5_6_30/0.6)]">
                <div class="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span class="flex items-center gap-2 text-[13px] font-bold">
                        <span aria-hidden="true">{{ pizzasOnly ? $t('yourOrder.progress', { n: pizzaCount, max: maxPerOrder }) : $t('yourOrder.title') }}</span>
                        <span class="sr-only">{{ $t('yourOrder.label', cart.count) }}</span>
                        <CountBadge v-if="!pizzasOnly" :count="cart.count" tone="primary" />
                    </span>
                    <OrderSlots v-if="maxPerOrder" :filled="pizzaCount" :max="maxPerOrder" />
                </div>
                <RouterLink
                    to="/cart"
                    class="flex min-h-12 items-center gap-1.5 rounded-[14px] bg-primary px-4.5 text-[15px] font-extrabold text-primary-foreground"
                >
                    {{ $t('yourOrder.checkout') }}
                    <ArrowRightIcon class="size-4" aria-hidden="true" />
                </RouterLink>
            </div>
        </div>
    </Transition>
</template>
