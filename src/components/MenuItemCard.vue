<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Loader2Icon } from '@lucide/vue'
import type { MenuProduct } from '@/api'
import { usePrice } from '@/composables/usePrice'
import ProductImage from '@/components/ProductImage.vue'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

// One product on the menu. One tap adds one to the order; quantities are changed in the order.
const props = defineProps<{
    product: MenuProduct
    disabled?: boolean
    // This card's own add is in flight (others are only disabled)
    adding?: boolean
    // Out of stock for this service: still shown, but can't be ordered
    unavailable?: boolean
    // A pizza while every pizza is claimed for tonight
    soldOut?: boolean
    // A pizza while the order already has the most pizzas allowed
    full?: boolean
    // "Most claimed tonight"
    highlight?: boolean
    // h4 when the card sits under a product type heading
    headingTag?: 'h3' | 'h4'
}>()

const emit = defineEmits<{ order: [] }>()

const { t } = useI18n()
const { formatPrice } = usePrice()

// Follows whether the picture actually rendered, so a broken one gets the text-only padding too.
// Starts from the src so the first frame is already laid out right (no shift on mount).
const hasImage = ref(!!props.product.image)

// Why the button can't add right now, most specific first; null when it can
const blocker = computed(() => {
    if(props.unavailable) return 'unavailable'
    if(props.soldOut) return 'soldOut'
    if(props.full) return 'full'
    return null
})

const isDisabled = computed(() => props.disabled || !!blocker.value)

const BLOCKER_TEXT = {
    unavailable: ['menu.outOfStock', 'menu.outOfStockItem'],
    soldOut: ['menu.soldOut', 'menu.soldOutItem'],
    full: ['menu.orderFull', 'menu.orderFullItem'],
} as const

const label = computed(() => (blocker.value ? t(BLOCKER_TEXT[blocker.value][0]) : t('menu.addToOrder')))
const ariaLabel = computed(() => (blocker.value
    ? t(BLOCKER_TEXT[blocker.value][1], { title: props.product.title })
    : t('menu.addItem', { title: props.product.title })))
</script>

<template>
    <Card
        class="relative h-full gap-0 overflow-hidden rounded-[22px] border border-white/9 py-0 ring-0"
        :class="{ 'card-adding': adding, 'border-success/45': highlight }"
        :data-adding="adding || undefined"
    >
        <ProductImage
            variant="card"
            :src="product.image"
            :alt="product.image_alt || product.title"
            @visible="hasImage = $event"
        />
        <Badge v-if="highlight" variant="success" data-test="most-claimed" class="absolute top-3.5 left-3.5 h-auto px-2.5 py-1 text-xs font-extrabold">
            {{ $t('menu.mostClaimed') }}
        </Badge>

        <CardContent class="flex flex-1 flex-col gap-2.5 px-5 pt-4.5 pb-5" :class="{ 'pt-12': !hasImage && highlight, 'pt-6': !hasImage && !highlight }">
            <div class="flex items-baseline justify-between gap-3">
                <div>
                    <component :is="headingTag ?? 'h3'" class="text-[19px] font-bold text-foreground">
                        {{ product.title }}
                    </component>
                    <Badge v-if="unavailable" variant="destructive" class="mt-1" data-test="out-of-stock">
                        {{ $t('menu.outOfStock') }}
                    </Badge>
                </div>
                <p class="shrink-0 font-heading text-xl font-extrabold text-primary" data-test="price">{{ formatPrice(product.base_price) }}</p>
            </div>

            <p v-if="product.description" class="text-sm leading-relaxed text-muted-foreground">
                {{ product.description }}
            </p>

            <Button
                type="button"
                data-test="order"
                class="mt-auto h-11.5 w-full rounded-[14px] text-[15px] font-extrabold disabled:opacity-100"
                :class="isDisabled && !adding ? 'bg-secondary text-muted-foreground' : 'bg-primary text-primary-foreground hover:bg-primary/90'"
                :disabled="isDisabled"
                :aria-busy="adding"
                :aria-label="adding ? undefined : ariaLabel"
                @click="emit('order')"
            >
                <template v-if="adding">
                    <Loader2Icon class="size-4 animate-spin" aria-hidden="true" />
                    {{ $t('menu.adding') }}
                </template>
                <template v-else>{{ label }}</template>
            </Button>
        </CardContent>
    </Card>
</template>

<style scoped>
/* While this card's order is in flight, a light travels around its edge. Drawn as an overlay
   (a masked gradient ring) on top of the card's own border, so nothing shifts in layout. */
@property --border-angle {
    syntax: '<angle>';
    inherits: false;
    initial-value: 0deg;
}

.card-adding::after {
    content: '';
    position: absolute;
    inset: 0;
    padding: 2px;
    border-radius: inherit;
    pointer-events: none;
    background: conic-gradient(
        from var(--border-angle),
        transparent 0deg 200deg,
        var(--urgent) 300deg,
        var(--primary) 345deg,
        transparent 360deg
    );
    /* Keep only the padding area: the ring */
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
    -webkit-mask-composite: xor;
    mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
    animation: border-travel 1.2s linear infinite;
}

@keyframes border-travel {
    to {
        --border-angle: 360deg;
    }
}

/* No motion: a steady highlighted border instead of a moving one */
@media (prefers-reduced-motion: reduce) {
    .card-adding::after {
        animation: none;
        background: var(--primary);
    }
}
</style>
