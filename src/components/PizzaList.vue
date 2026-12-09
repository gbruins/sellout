<script setup lang="ts">
import { computed } from 'vue'
import type { MenuProduct, ServiceMenu } from '@/api'
import { groupMenuProducts } from '@/utils/menuSections'
import { Badge } from '@/components/ui/badge'
import MenuSection from './MenuSection.vue'

const props = defineProps<{
    menu: ServiceMenu | null
    disabled?: boolean
    maxPerOrder?: number
    // Pizzas are all claimed for tonight: they show "Sold out"; other items stay orderable
    soldOut?: boolean
    // The order already holds the most pizzas allowed (the server's own rule, see useOrderLimits)
    pizzaFull?: boolean
    // "Most claimed tonight"
    highlightId?: string | null
    // The product whose add is in flight, so only its card shows progress
    addingId?: string | null
}>()

// One tap adds one; quantities are changed in "Your order"
const emit = defineEmits<{ order: [product: MenuProduct, qty: number] }>()

// One section per product type, in menu order. A single section is shown without a heading,
// exactly like a plain list.
const sections = computed(() => groupMenuProducts(props.menu?.products ?? []))
const titled = computed(() => sections.value.length > 1)

// With one section the per-order note sits above the cards; otherwise on the Pizza heading
const headerNote = computed(() => !titled.value && !!props.maxPerOrder && sections.value.some((s) => s.limited))
</script>

<template>
    <!-- No visible heading (the menu is self-evident), but keep the landmark named for screen readers -->
    <section class="min-w-0" :aria-label="$t('menu.title')">
        <div v-if="headerNote && maxPerOrder" class="mb-4 flex justify-end">
            <Badge variant="quiet" data-test="max-per-order" class="h-auto px-3 py-1.5 text-xs font-bold tracking-wider uppercase">
                {{ $t('menu.maxPerOrder', { n: maxPerOrder }, maxPerOrder) }}
            </Badge>
        </div>

        <p v-if="!sections.length" data-test="no-menu" class="rounded-2xl border border-border bg-card px-3 py-8 text-center text-sm text-muted-foreground">
            {{ $t('menu.unavailable') }}
        </p>

        <div v-else class="space-y-10">
            <MenuSection
                v-for="section in sections"
                :key="section.key"
                :section="section"
                :titled="titled"
                :max-per-order="titled ? maxPerOrder : undefined"
                :disabled="disabled"
                :sold-out="soldOut"
                :pizza-full="pizzaFull"
                :highlight-id="highlightId"
                :adding-id="addingId"
                @order="(product) => emit('order', product, 1)"
            />
        </div>
    </section>
</template>
