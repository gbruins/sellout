<script setup lang="ts">
import { RouterLink } from 'vue-router'
import StoreOpenBadge from './StoreOpenBadge.vue'
import CartIndicator from './CartIndicator.vue'
import logoUrl from '@/assets/sp-logo-white.svg'
</script>

<template>
    <header>
        <div class="mx-auto flex min-h-18 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 xl:px-0">
            <div class="flex min-w-0 items-center gap-3.5">
                <RouterLink to="/" class="min-w-0 shrink" :aria-label="$t('app.homeLabel')">
                    <img :src="logoUrl" :alt="$t('app.name')" class="h-7 w-auto max-w-full sm:h-8" />
                </RouterLink>
                <StoreOpenBadge />
            </div>

            <CartIndicator />
        </div>
    </header>
</template>
