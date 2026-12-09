<script setup lang="ts">
// The "we're live" dot. `light` blinks (white, on the pink Live pill); `success` pings (teal).
// Both stop moving for visitors who prefer reduced motion.
withDefaults(defineProps<{ size?: 'sm' | 'lg', tone?: 'success' | 'light' }>(), { size: 'sm', tone: 'success' })
</script>

<template>
    <span v-if="tone === 'light'" class="size-1.5 rounded-full bg-white animate-live-blink" aria-hidden="true" />
    <span v-else class="relative flex" :class="size === 'lg' ? 'size-3.5' : 'size-1.5'" aria-hidden="true">
        <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75 motion-reduce:hidden" />
        <span class="relative rounded-full bg-success" :class="size === 'lg' ? 'size-3.5' : 'size-1.5'" />
    </span>
</template>
