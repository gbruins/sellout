<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import type { MenuProduct } from '@/api'
import { useServiceStore } from '@/stores/service'
import { useCartStore } from '@/stores/cart'
import { useOrderLimits } from '@/composables/useOrderLimits'
import { useServicePhase } from '@/composables/useServicePhase'
import FastestSellouts from '@/components/FastestSellouts.vue'
import MobileOrderBar from '@/components/MobileOrderBar.vue'
import OrderPanel from '@/components/OrderPanel.vue'
import PizzaList from '@/components/PizzaList.vue'
import ServiceClosedCard from '@/components/ServiceClosedCard.vue'
import ServiceHero from '@/components/ServiceHero.vue'
import ServiceStatusNotice from '@/components/ServiceStatusNotice.vue'

const service = useServiceStore()
const cart = useCartStore()
const router = useRouter()
const { t } = useI18n()
const { phase } = useServicePhase()
const { pizzaFull } = useOrderLimits()

const isClosed = computed(() => service.status === 'upcoming' || service.status === 'none')

const addingId = ref<string | null>(null)

async function onOrder(product: MenuProduct, qty: number) {
    addingId.value = product.id
    const added = await cart.addPizza(product, qty)
    addingId.value = null

    if(added) {
        toast.success(t('menu.added', { title: product.title, n: qty }, qty), {
            action: { label: t('menu.viewOrder'), onClick: () => router.push('/cart') },
        })
    }
    else if(cart.error) {
        toast.error(t(cart.error.key, cart.error.params ?? {}, cart.error.plural ?? 1))
        cart.clearError()
    }
}
</script>

<template>
    <div class="mx-auto w-full max-w-[1200px] px-4 pb-16 sm:px-6 xl:px-0" :class="{ 'max-lg:pb-32': cart.count > 0 }">
        <ServiceStatusNotice
            v-if="service.error || service.stale || (service.loading && !service.status)"
            :loading="service.loading"
            :error="service.error || service.stale"
            @retry="service.retry()"
        />

        <!-- Open, last call and sold out share one layout; the hero shows which it is -->
        <template v-if="phase">
            <div class="mt-2 flex items-center gap-8">
                <ServiceHero class="flex-1" />
                <OrderPanel class="w-[400px] shrink-0 max-lg:hidden xl:w-[432px]" />
            </div>

            <PizzaList
                class="mt-7 lg:mt-8"
                :menu="service.menu"
                :disabled="!!cart.busy"
                :adding-id="addingId"
                :max-per-order="service.service?.max_per_order"
                :sold-out="phase === 'soldOut'"
                :pizza-full="pizzaFull"
                :highlight-id="service.mostClaimedProductId"
                @order="onOrder"
            />

            <FastestSellouts class="mt-10 lg:mt-14" />

            <MobileOrderBar />
        </template>

        <ServiceClosedCard v-else-if="isClosed" :service="service.service" />
    </div>
</template>
