<script setup lang="ts">
import { computed, ref, watch } from 'vue'

// Every product picture on the storefront goes through here (specs/006-product-images FR-008).
// It renders nothing when there's no picture or it fails to load, so a missing or deleted file
// never shows a broken-image icon. Parents that reserve space for it listen to `visible`.
const props = defineProps<{
    src?: string | null
    alt: string
    variant: 'card' | 'thumb' | 'tile'
}>()

const emit = defineEmits<{ visible: [visible: boolean] }>()

const failed = ref(false)
watch(() => props.src, () => { failed.value = false })

const visible = computed(() => !!props.src && !failed.value)
watch(visible, (value) => emit('visible', value), { immediate: true })

const classes = {
    card: 'aspect-4/3 w-full object-cover',
    thumb: 'size-14 shrink-0 rounded-sm object-cover',
    // Fills its (positioned) parent: a spot in the "Your order" panel
    tile: 'absolute inset-0 size-full rounded-2xl object-cover',
}
</script>

<template>
    <img
        v-if="visible"
        :src="src!"
        :alt="alt"
        loading="lazy"
        data-test="product-image"
        :class="classes[variant]"
        @error="failed = true"
    >
</template>
