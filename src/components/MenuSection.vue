<script setup lang="ts">
import { computed } from 'vue'
import type { MenuProduct } from '@/api'
import { isLimited, type MenuSection } from '@/utils/menuSections'
import { Badge } from '@/components/ui/badge'
import MenuItemCard from './MenuItemCard.vue'

// One product type's part of the menu: an optional heading (with the per-order note when the
// section is capped) and its product cards. Only limited products (pizzas) feel the cap,
// tonight's sell-out, and the "Most claimed" highlight.

const props = defineProps<{
    section: MenuSection
    // Show the type heading; off when the menu has a single section
    titled?: boolean
    // Shown beside the heading of a limited section
    maxPerOrder?: number
    disabled?: boolean
    // Pizzas are all claimed for tonight
    soldOut?: boolean
    // The order already has the most pizzas allowed
    pizzaFull?: boolean
    highlightId?: string | null
    addingId?: string | null
}>()

const emit = defineEmits<{ order: [product: MenuProduct] }>()

const headingId = `menu-section-${props.section.key}`

// Full rows on wide screens: 3 across for 3 products, 4 across for 4 (from xl, where four fit)
const columns = computed(() => {
    const n = props.section.products.length
    if(n === 2) return ''
    return n === 4 || n > 6 ? 'xl:grid-cols-4' : 'lg:grid-cols-3'
})
</script>

<template>
    <section :aria-labelledby="titled && section.title ? headingId : undefined" data-test="menu-section">
        <div v-if="titled && section.title" class="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 :id="headingId" class="font-heading text-[28px] font-extrabold text-foreground" data-test="section-title">
                {{ section.title }}
            </h3>
            <Badge v-if="maxPerOrder && section.limited" variant="quiet" data-test="max-per-order" class="h-auto px-3 py-1.5 text-xs font-bold tracking-wider uppercase">
                {{ $t('menu.maxPerOrder', { n: maxPerOrder }, maxPerOrder) }}
            </Badge>
        </div>

        <ul class="grid grid-cols-1 gap-4 sm:grid-cols-2" :class="columns">
            <li v-for="product in section.products" :key="product.id">
                <MenuItemCard
                    :product="product"
                    :heading-tag="titled && section.title ? 'h4' : 'h3'"
                    :disabled="disabled"
                    :adding="addingId === product.id"
                    :unavailable="product.available === false"
                    :sold-out="soldOut && isLimited(product)"
                    :full="pizzaFull && isLimited(product)"
                    :highlight="!!highlightId && highlightId === product.id"
                    @order="emit('order', product)"
                />
            </li>
        </ul>
    </section>
</template>
