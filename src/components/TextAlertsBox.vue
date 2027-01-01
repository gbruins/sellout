<script setup lang="ts">
import { BellIcon } from '@lucide/vue'
import { useServiceStore } from '@/stores/service'
import PhoneSubscribeForm from './PhoneSubscribeForm.vue'

// The "We're open" text signup, set off in a yellow-outlined box (the same outline as the pickup
// ticket) so it's the one thing to do on the closed page. Hidden, like the form, when the server
// can't send texts, so no empty box is left behind
const serviceStore = useServiceStore()
</script>

<template>
    <section
        v-if="serviceStore.smsAlerts"
        data-test="text-alerts-box"
        class="mx-auto max-w-md rounded-2xl border-2 border-primary bg-primary/6 px-5 py-6 text-center sm:px-8"
        aria-labelledby="text-alerts-box-title"
    >
        <h2 id="text-alerts-box-title" class="flex items-center justify-center gap-2 font-heading text-xl font-semibold text-foreground">
            <BellIcon class="size-5 shrink-0 text-primary" aria-hidden="true" />
            {{ $t('textAlerts.boxTitle') }}
        </h2>
        <p class="mt-1 mb-4 text-sm text-muted-foreground">{{ $t('textAlerts.boxLead') }}</p>

        <PhoneSubscribeForm :prompt="false" />
    </section>
</template>
