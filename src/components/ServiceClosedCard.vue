<script setup lang="ts">
import { computed } from 'vue'
import type { ServiceWindow } from '@/api'
import { useServiceStore } from '@/stores/service'
import { formatShopRange, isSameShopDay } from '@/utils/shopTime'
import { useServerNow } from '@/composables/useServerNow'
import { Card, CardContent } from '@/components/ui/card'
import HowItWorks from './HowItWorks.vue'
import OpeningCountdown from './OpeningCountdown.vue'
import PushOptIn from './PushOptIn.vue'
import PhoneSubscribeForm from './PhoneSubscribeForm.vue'

// Shown instead of the open hero: before a service starts, between services, or once the
// current service has sold out (then `service` is the next one, if scheduled)
const props = defineProps<{ service: ServiceWindow | null, soldOut?: boolean }>()

const serviceStore = useServiceStore()

const range = computed(() => props.service ? formatShopRange(props.service.start_at, props.service.end_at, serviceStore.timezone) : null)

// "TONIGHT!" instead of the date when the service starts today, in the shop's time zone and on
// the server's clock (so it can't disagree with the date shown on other days)
const serverNow = useServerNow()
const isToday = computed(() => !!props.service && isSameShopDay(props.service.start_at, serverNow.value, serviceStore.timezone))
</script>

<template>
    <section class="mx-auto w-full max-w-2xl px-4 py-10 sm:py-14" aria-labelledby="service-closed-title">
        <Card class="rounded-[28px] border border-white/9 ring-0 shadow-[0_30px_80px_rgb(5_6_30/0.45)]">
            <CardContent class="px-6 py-8 text-center sm:px-10">
                <p class="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-primary">
                    {{ soldOut ? $t('closed.soldOut') : $t('closed.closed') }}
                </p>

                <template v-if="service">
                    <h1 id="service-closed-title" class="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
                        {{ $t('closed.nextService') }}
                    </h1>
                    <p v-if="range && isToday" data-test="service-tonight" class="mt-3 font-heading text-3xl font-extrabold uppercase tracking-wide text-primary sm:text-4xl">{{ $t('closed.tonight') }}</p>
                    <p v-else-if="range" data-test="service-date" class="mt-3 text-lg text-foreground">{{ range.date }}</p>
                    <p v-if="range" data-test="service-times" class="mt-1 text-xl font-semibold text-foreground sm:text-2xl">{{ range.times }}</p>
                    <p v-if="service.notes" data-test="service-notes" class="mt-2 text-sm text-muted-foreground">{{ service.notes }}</p>
                    <OpeningCountdown v-if="service.start_at" :start-at="service.start_at" />
                </template>

                <template v-else>
                    <h1 id="service-closed-title" class="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
                        {{ $t('closed.noService') }}
                    </h1>
                    <p class="mt-3 text-sm text-muted-foreground">{{ $t('closed.checkBack') }}</p>
                </template>

                <!-- Push first: it's how most customers hear we've opened. Texts cover everyone
                     else (and render alone where push can't work). -->
                <div class="mt-8 flex flex-col gap-6 border-t border-border pt-6">
                    <PushOptIn />
                    <PhoneSubscribeForm />
                </div>
            </CardContent>
        </Card>

        <HowItWorks v-if="!soldOut" class="mt-12" :service="service" />
    </section>
</template>
