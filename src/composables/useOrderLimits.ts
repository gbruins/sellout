import { computed } from 'vue'
import type { CartLineData } from '@/api'
import { useCartStore } from '@/stores/cart'
import { useServiceStore } from '@/stores/service'
import { isLimited } from '@/utils/menuSections'

/**
 * The visitor's order split the way the storefront shows it: pizzas (which count toward
 * max_per_order and stock) and other items (bread, drinks…, never capped).
 *
 * Cart lines don't say whether a product is a pizza, so the menu answers that. A line whose
 * product isn't on the menu is treated as a pizza, the same safe side as `isLimited`.
 */
export function useOrderLimits() {
    const cart = useCartStore()
    const service = useServiceStore()

    const limitedById = computed(() => new Map((service.menu?.products ?? []).map((p) => [p.id, isLimited(p)])))
    const isPizzaLine = (line: CartLineData) => limitedById.value.get(line.product.id) ?? true

    const lines = computed(() => cart.cart?.cart_items ?? [])
    const pizzaLines = computed(() => lines.value.filter(isPizzaLine))
    const otherLines = computed(() => lines.value.filter((line) => !isPizzaLine(line)))

    const pizzaCount = computed(() => pizzaLines.value.reduce((sum, line) => sum + line.qty, 0))
    const maxPerOrder = computed(() => service.service?.max_per_order ?? null)

    // Mirrors the server: an order's pizzas can't pass the per-order cap or what is left
    const pizzaLimit = computed(() => Math.min(maxPerOrder.value ?? Infinity, service.remaining))
    const pizzaFull = computed(() => pizzaCount.value >= pizzaLimit.value)

    return { pizzaLines, otherLines, pizzaCount, maxPerOrder, pizzaFull }
}
