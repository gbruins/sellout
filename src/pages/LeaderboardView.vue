<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { TrophyIcon } from '@lucide/vue'
import { api, type LeaderboardEntry } from '@/api'
import LeaderboardRow from '@/components/LeaderboardRow.vue'
import { Button } from '@/components/ui/button'

// The top customers by paid orders (GET /leaderboard). The server only ever sends a first
// name and last initial; customers without a first name get a placeholder.
const entries = ref<LeaderboardEntry[]>([])
const state = ref<'loading' | 'ready' | 'failed'>('loading')

async function load() {
    state.value = 'loading'
    try {
        entries.value = await api.leaderboard.top()
        state.value = 'ready'
    }
    catch {
        state.value = 'failed'
    }
}

onMounted(load)
</script>

<template>
    <section class="mx-auto w-full max-w-2xl px-4 py-12 sm:py-16">
        <h1 class="flex items-center gap-3 font-heading text-3xl font-semibold text-foreground sm:text-4xl">
            <TrophyIcon class="size-8 text-primary" aria-hidden="true" />
            {{ $t('leaderboard.title') }}
        </h1>
        <p class="mt-3 text-muted-foreground">{{ $t('leaderboard.subtitle') }}</p>

        <div class="mt-8 rounded-[28px] border border-white/9 bg-card px-5 py-4.5">
            <p v-if="state === 'loading'" role="status" class="py-6 text-center text-muted-foreground">{{ $t('common.loading') }}</p>

            <div v-else-if="state === 'failed'" class="flex flex-col items-center gap-4 py-6 text-center" data-test="leaderboard-failed">
                <p class="text-muted-foreground">{{ $t('leaderboard.failed') }}</p>
                <Button type="button" variant="outline" class="h-11" @click="load">{{ $t('common.retry') }}</Button>
            </div>

            <p v-else-if="!entries.length" class="py-6 text-center text-muted-foreground" data-test="leaderboard-empty">{{ $t('leaderboard.empty') }}</p>

            <template v-else>
                <ol class="flex flex-col gap-0.5" data-test="leaderboard">
                    <li v-for="entry in entries" :key="entry.rank">
                        <LeaderboardRow :rank="entry.rank" :label="entry.display_name ?? $t('leaderboard.mystery')" :variant="entry.rank <= 3 ? 'top' : 'default'">
                            <template #trail="{ valueClass }">
                                <span data-test="order-count" class="font-heading text-[17px] font-extrabold tabular-nums" :class="valueClass">
                                    {{ $t('leaderboard.orders', entry.order_count) }}
                                </span>
                            </template>
                        </LeaderboardRow>
                    </li>
                </ol>
            </template>
        </div>

        <p class="mt-4 text-center text-xs text-muted-foreground">{{ $t('leaderboard.privacy') }}</p>
    </section>
</template>
