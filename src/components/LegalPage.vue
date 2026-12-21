<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useServiceStore } from '@/stores/service'

// A policy page (Privacy Policy, Terms & Conditions): title, last-updated date, then sections of
// paragraphs from `<page>.sections` in the locale. Twilio's 10DLC review reads these pages.
const props = defineProps<{ page: 'privacy' | 'terms' }>()

// Change this whenever either page's wording changes
const UPDATED = 'December 20, 2026'

type Section = { title: string, paragraphs: string[] }

const { tm, rt } = useI18n()
const sections = computed(() => (tm(`${props.page}.sections`) as unknown as Section[]).map((section) => ({
    title: rt(section.title),
    paragraphs: section.paragraphs.map((p) => rt(p)),
})))

const serviceStore = useServiceStore()
</script>

<template>
    <article class="mx-auto w-full max-w-2xl px-4 py-16 sm:py-20" :data-test="`legal-${page}`">
        <h1 class="font-heading text-3xl font-semibold text-foreground sm:text-4xl">{{ $t(`${page}.title`) }}</h1>
        <p class="mt-2 text-sm text-muted-foreground">{{ $t('legal.updated', { date: UPDATED }) }}</p>
        <p class="mt-6 leading-relaxed text-foreground">{{ $t(`${page}.intro`) }}</p>

        <section v-for="section in sections" :key="section.title" class="mt-8">
            <h2 class="font-heading text-xl font-semibold text-foreground">{{ section.title }}</h2>
            <p v-for="paragraph in section.paragraphs" :key="paragraph" class="mt-3 leading-relaxed text-muted-foreground">{{ paragraph }}</p>
        </section>

        <p v-if="serviceStore.shop?.phone" data-test="legal-contact" class="mt-10 font-medium text-foreground">
            {{ $t('legal.contact', { phone: serviceStore.shop.phone }) }}
        </p>
    </article>
</template>
