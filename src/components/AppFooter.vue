<script setup lang="ts">
import { RouterLink } from 'vue-router'
import brandmarkUrl from '@/assets/sp-brandmark-light.svg'

const year = new Date().getFullYear()
</script>

<template>
    <footer class="border-t border-border">
        <div class="mx-auto flex max-w-[1200px] flex-col gap-5 px-4 py-8 xl:px-0 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <img :src="brandmarkUrl" :alt="$t('app.name')" class="h-10 w-auto self-start sm:self-auto" />

            <!-- About stays hidden while the storefront is a single page; to bring it back, add:
                <RouterLink class="text-muted-foreground hover:text-primary" to="/about">{{ $t('nav.about') }}</RouterLink>
            -->
            <nav class="flex flex-wrap gap-x-5 gap-y-2 text-sm" :aria-label="$t('nav.footer')">
                <RouterLink class="text-muted-foreground hover:text-primary" to="/leaderboard" data-test="footer-leaderboard">{{ $t('nav.leaderboard') }}</RouterLink>
                <RouterLink class="text-muted-foreground hover:text-primary" to="/sms" data-test="footer-sms">{{ $t('nav.sms') }}</RouterLink>
                <RouterLink class="text-muted-foreground hover:text-primary" to="/terms" data-test="footer-terms">{{ $t('nav.terms') }}</RouterLink>
                <RouterLink class="text-muted-foreground hover:text-primary" to="/privacy" data-test="footer-privacy">{{ $t('nav.privacy') }}</RouterLink>
            </nav>

            <p class="text-sm text-muted-foreground">{{ $t('app.copyright', { year }) }}</p>
        </div>
    </footer>
</template>
