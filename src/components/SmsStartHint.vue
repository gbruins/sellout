<script setup lang="ts">
import { computed } from 'vue'
import { useServiceStore } from '@/stores/service'
import { formatUsPhone } from '@/utils/phone'

// Under "check your texts and reply YES": a number that once replied STOP gets no texts at all
// (not even that one) until it texts START, and START also confirms the signup. Shown to
// everyone, so it never reveals who opted out. Renders nothing until the server gives the number.
const serviceStore = useServiceStore()

const number = computed(() => serviceStore.smsNumber)
</script>

<template>
    <i18n-t v-if="number" keypath="textAlerts.noText" tag="p" scope="global" data-test="sms-start-hint" class="mt-2 text-xs text-muted-foreground">
        <template #number>
            <a :href="`sms:${number}`" class="whitespace-nowrap font-bold text-primary underline-offset-4 hover:underline">{{ formatUsPhone(number) }}</a>
        </template>
    </i18n-t>
</template>
