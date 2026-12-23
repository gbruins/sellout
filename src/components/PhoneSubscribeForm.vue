<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { isUsPhone, useTextAlertsStore } from '@/stores/textAlerts'
import { useServiceStore } from '@/stores/service'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import SmsPolicyLinks from './SmsPolicyLinks.vue'
import SmsStartHint from './SmsStartHint.vue'

// "Text me when you open". Hidden when the server can't send texts, unless `alwaysShow` (the /sms
// page, which must show the flow even then: there it renders disabled with a "starting soon" note).
// `inline` puts the field and button side by side from sm up; `stacked` keeps them in a column
// (the narrow countdown panel)
const props = withDefaults(defineProps<{ layout?: 'inline' | 'stacked', alwaysShow?: boolean }>(), { layout: 'inline', alwaysShow: false })

const { t } = useI18n()
const serviceStore = useServiceStore()
const store = useTextAlertsStore()

const enabled = computed(() => serviceStore.smsAlerts)

const phone = ref('')
const invalid = ref(false)

async function onSubmit() {
    if(!enabled.value) {
        return
    }

    invalid.value = !isUsPhone(phone.value)
    if(invalid.value) {
        return
    }

    // The exact wording shown is sent along, as the record of what the customer agreed to
    await store.signup(phone.value.trim(), t('textAlerts.consent'))

    if(!store.error) {
        phone.value = ''
    }
}
</script>

<template>
    <template v-if="enabled || props.alwaysShow">
        <div v-if="store.signedUp">
            <p role="status" data-test="text-alerts-success" class="text-sm text-foreground">{{ $t('textAlerts.success') }}</p>
            <SmsStartHint />
        </div>

        <div v-else>
            <p class="mb-3 text-sm text-muted-foreground">{{ $t('textAlerts.prompt') }}</p>

            <form class="mx-auto flex max-w-sm flex-col gap-2" :class="{ 'sm:flex-row': layout === 'inline' }" novalidate @submit.prevent="onSubmit">
                <Label for="text-alerts-phone" class="sr-only">{{ $t('textAlerts.phoneLabel') }}</Label>
                <input
                    id="text-alerts-phone"
                    v-model="phone"
                    type="tel"
                    name="phone"
                    autocomplete="tel-national"
                    inputmode="tel"
                    :placeholder="$t('textAlerts.placeholder')"
                    data-test="text-alerts-phone"
                    :disabled="store.loading || !enabled"
                    :aria-invalid="invalid || store.error === 'invalid' || undefined"
                    :aria-describedby="invalid || store.error ? 'text-alerts-error text-alerts-consent' : 'text-alerts-consent'"
                    class="h-11 w-full rounded-lg border border-input bg-[#0d1036] px-3.5 text-base text-foreground placeholder:text-muted-foreground disabled:opacity-60 aria-invalid:border-destructive sm:text-sm"
                >
                <Button
                    type="submit"
                    data-test="text-alerts-submit"
                    :disabled="store.loading || !enabled"
                    class="h-11 shrink-0 rounded-lg bg-primary font-extrabold text-primary-foreground hover:bg-primary/90"
                >
                    {{ store.loading ? $t('textAlerts.submitting') : $t('textAlerts.submit') }}
                </Button>
            </form>

            <p v-if="invalid || store.error" id="text-alerts-error" role="alert" data-test="text-alerts-error" class="mt-2 text-sm text-destructive">
                {{ $t(`textAlerts.${invalid ? 'invalid' : store.error}`) }}
            </p>
            <p v-if="!enabled" data-test="text-alerts-coming-soon" class="mt-2 text-sm text-muted-foreground">{{ $t('textAlerts.comingSoon') }}</p>
            <p id="text-alerts-consent" data-test="text-alerts-consent" class="mx-auto mt-3 max-w-sm text-xs text-muted-foreground">
                {{ $t('textAlerts.consent') }} <SmsPolicyLinks />
            </p>
        </div>
    </template>
</template>
