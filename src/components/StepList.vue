<script setup lang="ts">
import { ChevronRightIcon } from '@lucide/vue'

// Numbered "how it works" steps: plain text with outlined numbers, so nothing looks clickable.
// `steps` are already-translated labels.
defineProps<{ steps: string[], label: string }>()
</script>

<template>
    <ol :aria-label="label" class="flex flex-wrap items-center gap-x-2.5 gap-y-2" data-test="steps">
        <template v-for="(step, i) in steps" :key="step">
            <li class="inline-flex items-center gap-2 text-[13px] font-semibold text-foreground/85">
                <span aria-hidden="true" class="flex size-[22px] items-center justify-center rounded-full border-[1.5px] border-white/30 text-[11px] font-extrabold text-foreground">{{ i + 1 }}</span>
                {{ step }}
            </li>
            <ChevronRightIcon v-if="i < steps.length - 1" class="size-3.5 text-muted-foreground/60 max-sm:hidden" aria-hidden="true" />
        </template>
    </ol>
</template>
