<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
    <!-- "See our Terms and Privacy Policy" beside every text opt-in, as carriers expect -->
    <i18n-t keypath="textAlerts.policies" tag="span" scope="global" data-test="sms-policy-links">
        <template #terms>
            <RouterLink to="/terms" class="underline hover:text-primary">{{ $t('titles.terms') }}</RouterLink>
        </template>
        <template #privacy>
            <RouterLink to="/privacy" class="underline hover:text-primary">{{ $t('titles.privacy') }}</RouterLink>
        </template>
    </i18n-t>
</template>
