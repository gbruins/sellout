import { toValue, type MaybeRefOrGetter } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import type { CartLineData } from '@/api'
import { useCartStore } from '@/stores/cart'

/**
 * Editing one cart line: the cart page's stepper and the home page's "Your order" panel share
 * this, so removing always offers the same Undo. The server decides every resulting quantity.
 */
export function useCartLineActions(line: MaybeRefOrGetter<CartLineData>) {
    const cart = useCartStore()
    const { t } = useI18n()

    // Removing is one tap, so it's undoable: Undo orders the same product and quantity again
    async function remove() {
        const { id, product, qty } = toValue(line)
        if(await cart.remove(id)) {
            toast(t('cart.removed', { title: product.title }), {
                action: { label: t('common.undo'), onClick: () => cart.addPizza(product, qty) },
            })
        }
    }

    // Minus at 1 removes the line
    function minus() {
        const { id, qty } = toValue(line)
        return qty <= 1 ? remove() : cart.setQty(id, qty - 1)
    }

    function plus() {
        const { id, qty } = toValue(line)
        return cart.setQty(id, qty + 1)
    }

    return { remove, minus, plus }
}
