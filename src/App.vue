<script setup lang="ts">
import { RouterView } from 'vue-router'
import { useMediaQuery } from '@vueuse/core'
import DefaultLayout from '@/layouts/DefaultLayout.vue';
import { Toaster } from '@/components/ui/sonner';

// At the top right a toast would cover "Your order" on wide screens; on phones the order bar
// is at the bottom, so there they stay on top
const isWide = useMediaQuery('(min-width: 1024px)')
</script>

<template>
    <component :is="$route.meta.layout || DefaultLayout">
        <router-view />
    </component>
    <Toaster :position="isWide ? 'bottom-right' : 'top-right'" rich-colors />
</template>
