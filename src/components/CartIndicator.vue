<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ShoppingBagIcon } from '@lucide/vue'
import { useCartStore } from '@/stores/cart'
import { useServiceStore } from '@/stores/service'
import CountBadge from './CountBadge.vue'

const cart = useCartStore()
const service = useServiceStore()

// While closed, an empty order has nothing to show or do — but a non-empty one (including a
// locked, mid-checkout cart) still needs a way back, regardless of service status.
const visible = computed(() => service.status === null || service.status === 'open' || cart.count > 0)
</script>

<template>
    <RouterLink
        v-if="visible"
        to="/cart"
        :aria-label="$t('yourOrder.label', cart.count)"
        data-test="cart-indicator"
        class="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-primary py-2.5 pr-3 pl-3.5 sm:pl-4 text-sm font-extrabold text-primary-foreground transition-colors hover:bg-primary/90"
    >
        <ShoppingBagIcon class="size-4" aria-hidden="true" />
        <span class="max-sm:hidden">{{ $t('yourOrder.title') }}</span>
        <!-- No count until the order has loaded (rather than a misleading 0), and none while empty -->
        <CountBadge v-if="cart.loaded && cart.count > 0" :count="cart.count" data-test="cart-count" />
    </RouterLink>
</template>
