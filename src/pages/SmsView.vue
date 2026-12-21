<script setup lang="ts">
import PhoneSubscribeForm from '@/components/PhoneSubscribeForm.vue'
import SmsPolicyLinks from '@/components/SmsPolicyLinks.vue'

// Both text opt-ins on one public page, always visible: Twilio's 10DLC reviewers need to see the
// sign-up flow, which elsewhere only appears at checkout or while the store is closed.
</script>

<template>
    <section class="mx-auto w-full max-w-2xl px-4 py-16 sm:py-20" data-test="sms-page">
        <h1 class="font-heading text-3xl font-semibold text-foreground sm:text-4xl">{{ $t('sms.title') }}</h1>
        <p class="mt-6 leading-relaxed text-foreground">{{ $t('sms.intro') }}</p>

        <h2 class="mt-10 font-heading text-xl font-semibold text-foreground">{{ $t('sms.orderTitle') }}</h2>
        <p class="mt-3 leading-relaxed text-muted-foreground">{{ $t('sms.orderBody') }}</p>
        <blockquote data-test="sms-order-consent" class="mt-3 rounded-lg border border-border bg-card p-4 text-sm text-foreground">{{ $t('sms.orderConsent') }}</blockquote>

        <h2 class="mt-10 font-heading text-xl font-semibold text-foreground">{{ $t('sms.openTitle') }}</h2>
        <p class="mt-3 leading-relaxed text-muted-foreground">{{ $t('sms.openBody') }}</p>
        <blockquote data-test="sms-open-confirm" class="mt-3 rounded-lg border border-border bg-card p-4 text-sm text-foreground">{{ $t('sms.openConfirm') }}</blockquote>

        <div class="mt-6 rounded-2xl border border-white/9 bg-panel p-6 text-center">
            <PhoneSubscribeForm always-show />
        </div>

        <p class="mt-8 text-sm text-muted-foreground">{{ $t('sms.stop') }} <SmsPolicyLinks /></p>
    </section>
</template>
