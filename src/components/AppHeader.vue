<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useServiceStore } from '@/stores/service'
import { useServicePhase } from '@/composables/useServicePhase'
import StoreOpenBadge from './StoreOpenBadge.vue'
import CartIndicator from './CartIndicator.vue'
import PickupInfo from './PickupInfo.vue'
import logoUrl from '@/assets/sp-logo-white.svg'

const route = useRoute()
const service = useServiceStore()
const { phase } = useServicePhase()

const isHome = computed(() => route.name === 'home')
// While a service runs, the home page has its own "Your order" (the panel, or the phone bar),
// so the header doesn't repeat it and shows where to pick up instead
const homeHasOrder = computed(() => isHome.value && phase.value !== null)
// The cart page is the order, so a button to it would only distract from checking out. After
// checkout the cart is empty, and the pickup code should be the only thing in yellow.
const isCheckout = computed(() => route.name === 'cart' || route.name === 'order-complete')
// Buying the last pizzas is what sells the shop out, so "Sold out" on those pages would read as
// bad news about the visitor's own order. The cart page says so itself when an order can't be paid for.
const showBadge = computed(() => !isCheckout.value)
// Elsewhere, nothing until the route and, on the home page, the service are known, so the button never flashes
const showCart = computed(() => !!route.name && !isCheckout.value && !homeHasOrder.value && !(isHome.value && service.status === null && !service.error))
</script>

<template>
    <header>
        <div class="mx-auto flex min-h-18 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 xl:px-0">
            <div class="flex min-w-0 items-center gap-3.5">
                <RouterLink to="/" class="min-w-0 shrink" :aria-label="$t('app.homeLabel')">
                    <img :src="logoUrl" :alt="$t('app.name')" class="h-7 w-auto max-w-full sm:h-8" />
                </RouterLink>
                <StoreOpenBadge v-if="showBadge" />
            </div>

            <PickupInfo v-if="homeHasOrder" inline class="max-lg:hidden" />
            <CartIndicator v-else-if="showCart" />
        </div>
    </header>
</template>
