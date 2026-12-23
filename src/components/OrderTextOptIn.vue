<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CompleteOrder } from '@/composables/useOrderConfirmation'
import { useTextAlertsStore } from '@/stores/textAlerts'
import { useServiceStore } from '@/stores/service'
import { Button } from '@/components/ui/button'
import SmsPolicyLinks from './SmsPolicyLinks.vue'
import SmsStartHint from './SmsStartHint.vue'

// One tap on the order page: "text me when you open next time", using the phone from checkout.
// The phone never reaches the browser; the server only returns its last four digits.
const props = defineProps<{ sessionId: string, order: CompleteOrder }>()

const { t } = useI18n()
const store = useTextAlertsStore()
const serviceStore = useServiceStore()

// Already signed up from an earlier order, or opted out (we don't ask again after a STOP)
const existing = computed(() => props.order.sms_alerts)
const visible = computed(() => serviceStore.smsAlerts && props.order.has_phone && existing.value !== 'opted_out')

function signUp() {
    store.signupFromOrder(props.sessionId, t('textAlerts.consent'))
}
</script>

<template>
    <div class="mx-auto mt-8 max-w-sm rounded-lg border border-border bg-card p-4" data-test="order-text-opt-in" v-if="visible">
        <template v-if="store.signedUp">
            <p role="status" data-test="order-text-success" class="text-sm text-foreground">
                {{ store.phoneLast4 ? $t('textAlerts.orderSuccess', { last4: store.phoneLast4 }) : $t('textAlerts.orderPending') }}
            </p>
            <SmsStartHint />
        </template>
        <p v-else-if="existing === 'active'" data-test="order-text-active" class="text-sm text-foreground">{{ $t('textAlerts.orderActive') }}</p>
        <template v-else-if="existing === 'pending'">
            <p data-test="order-text-pending" class="text-sm text-foreground">{{ $t('textAlerts.orderPending') }}</p>
            <SmsStartHint />
        </template>

        <template v-else>
            <p class="mb-3 text-sm font-medium text-foreground">{{ $t('textAlerts.orderPrompt') }}</p>
            <Button
                type="button"
                data-test="order-text-submit"
                :disabled="store.loading"
                class="h-11 w-full rounded-lg bg-primary font-extrabold text-primary-foreground hover:bg-primary/90"
                @click="signUp"
            >
                {{ store.loading ? $t('textAlerts.submitting') : $t('textAlerts.orderButton') }}
            </Button>
            <p v-if="store.error" role="alert" data-test="order-text-error" class="mt-2 text-sm text-destructive">{{ $t(`textAlerts.${store.error}`) }}</p>
            <p class="mt-3 text-xs text-muted-foreground">{{ $t('textAlerts.consent') }} <SmsPolicyLinks /></p>
        </template>
    </div>
</template>
