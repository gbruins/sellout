<script setup lang="ts">
// The pickup code as a ticket: the one thing to bring, so it outranks every other card on the page
defineProps<{ code: string | number | null }>()
</script>

<template>
    <div data-test="pickup-ticket" class="mx-auto mt-8 max-w-sm rounded-2xl border-2 border-primary bg-card text-center">
        <div class="px-4 pt-5 pb-4">
            <p class="text-sm font-medium uppercase tracking-wide text-muted-foreground">{{ $t('order.codeLabel') }}</p>
            <p data-test="pickup-code" class="mt-2 font-heading text-7xl font-extrabold tracking-widest text-primary sm:text-8xl">{{ code }}</p>
        </div>
        <div class="border-t-2 border-dashed border-primary/50 px-4 py-4">
            <p class="font-heading text-xl font-semibold text-foreground">{{ $t('order.codeHint') }}</p>
            <p class="mt-1 text-sm text-muted-foreground">{{ $t('order.codeSave') }}</p>
        </div>
    </div>
</template>
