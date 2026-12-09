<script setup lang="ts">
// The round count chip on order buttons. Decorative: the surrounding control's label says the
// count. `inverse` is the dark chip that sits on a yellow button; `primary` a yellow chip.
withDefaults(defineProps<{ count: number, tone?: 'inverse' | 'primary' }>(), { tone: 'inverse' })
</script>

<template>
    <span
        aria-hidden="true"
        data-test="count-badge"
        class="inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[13px] font-extrabold"
        :class="tone === 'inverse' ? 'bg-primary-foreground text-primary' : 'bg-primary text-primary-foreground'"
    >{{ count }}</span>
</template>
