<script setup lang="ts">
import { onMounted } from 'vue'
import { BellIcon, BellRingIcon, ShareIcon } from '@lucide/vue'
import { usePushStore } from '@/stores/push'
import { Button } from '@/components/ui/button'

// "Notify me when we open" by push, shown beside the email signup. On an iPhone or iPad in a
// Safari tab it explains Add to Home Screen first, because iOS only allows push from there.
// Renders nothing where push can't work (unsupported browser, push not set up on the server).
const push = usePushStore()

onMounted(() => {
    push.init()
})
</script>

<template>
    <div v-if="push.status === 'needsInstall'" data-test="push-install" class="text-left">
        <p class="mb-1 flex items-center justify-center gap-2 text-sm font-semibold text-foreground">
            <BellIcon class="size-4 text-primary" aria-hidden="true" />
            {{ $t('push.heading') }}
        </p>
        <p class="mb-3 text-center text-sm text-muted-foreground">{{ $t('push.install.prompt') }}</p>
        <ol class="mx-auto max-w-sm list-decimal space-y-1.5 pl-6 text-sm text-foreground/85 marker:font-bold marker:text-primary">
            <li>
                <i18n-t keypath="push.install.step1" scope="global">
                    <template #icon>
                        <ShareIcon class="inline size-4 align-[-3px] text-foreground" role="img" :aria-label="$t('push.install.shareIcon')" />
                    </template>
                </i18n-t>
            </li>
            <li>{{ $t('push.install.step2') }}</li>
            <li>{{ $t('push.install.step3') }}</li>
        </ol>
    </div>

    <div v-else-if="push.status === 'ready'" data-test="push-ready">
        <p class="mb-3 text-sm text-muted-foreground">{{ $t('push.prompt') }}</p>
        <Button
            type="button"
            data-test="push-enable"
            :disabled="push.loading"
            class="h-11 rounded-lg bg-primary px-4 font-extrabold text-primary-foreground hover:bg-primary/90"
            @click="push.enable()"
        >
            <BellIcon aria-hidden="true" />
            {{ push.loading ? $t('push.enabling') : $t('push.enable') }}
        </Button>
        <p v-if="push.error" role="alert" data-test="push-error" class="mt-2 text-sm text-destructive">{{ $t('push.failed') }}</p>
    </div>

    <div v-else-if="push.status === 'subscribed'" data-test="push-subscribed" class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
        <p role="status" class="flex items-center gap-2 text-sm text-foreground">
            <BellRingIcon class="size-4 text-success" aria-hidden="true" />
            {{ $t('push.on') }}
        </p>
        <Button type="button" variant="link" size="sm" data-test="push-disable" :disabled="push.loading" class="text-muted-foreground" @click="push.disable()">
            {{ $t('push.disable') }}
        </Button>
    </div>

    <p v-else-if="push.status === 'denied'" data-test="push-denied" class="text-sm text-muted-foreground">
        {{ $t('push.denied') }}
    </p>
</template>
