<script setup lang="ts">
import { computed } from 'vue'
import { MapPinIcon, PhoneIcon } from '@lucide/vue'
import { useServiceStore } from '@/stores/service'

// Where to pick up, from the shop's own address (set by the owner in the admin app). Renders
// nothing until an address exists.
// `compact` drops the state and zip: customers of a local shop know where it is, and the
// street and city are enough to recognise it. The directions link always uses the full address.
// `inline` is the compact address as one plain line, for the header and the hero.
const props = withDefaults(defineProps<{ compact?: boolean, inline?: boolean }>(), { compact: false, inline: false })

const service = useServiceStore()

const addressLines = (full: boolean) => {
    const shop = service.shop
    if(!shop?.address_line1) {
        return []
    }

    const locality = full
        ? [shop.address_city, [shop.address_state, shop.address_postal_code].filter(Boolean).join(' ')].filter(Boolean).join(', ')
        : shop.address_city

    return [shop.address_line1, shop.address_line2, locality].filter((line): line is string => !!line)
}

const lines = computed(() => addressLines(!props.compact && !props.inline))

const directionsUrl = computed(() =>
    `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addressLines(true).join(', '))}`)

const phone = computed(() => service.shop?.phone ?? null)
</script>

<template>
    <div v-if="lines.length && inline" data-test="pickup-info" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px]">
        <div class="flex items-center gap-2">
            <MapPinIcon class="size-[18px] shrink-0 text-primary" aria-hidden="true" />
            <span>{{ $t('pickup.heading') }}</span>
            <address class="not-italic">{{ lines.join(', ') }}</address>
        </div>
        <a :href="directionsUrl" target="_blank" rel="noopener" class="font-bold text-primary underline-offset-4 hover:underline">{{ $t('pickup.directions') }}</a>
        <a v-if="phone" :href="`tel:${phone}`" class="font-bold text-primary underline-offset-4 hover:underline">{{ $t('pickup.call', { phone }) }}</a>
    </div>
    <div v-else-if="lines.length" data-test="pickup-info" class="flex items-start gap-3 text-sm leading-relaxed">
        <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/7 text-primary" aria-hidden="true">
            <MapPinIcon class="size-5" />
        </span>
        <div class="text-muted-foreground">
            <p class="font-bold text-foreground">{{ $t('pickup.heading') }}</p>
            <!-- Compact is one line where space is tight; each part stays whole, so a narrow
                 screen wraps at the comma, never mid-name. The full address stacks. -->
            <address v-if="compact" class="not-italic">
                <template v-for="(line, i) in lines" :key="line"><span class="whitespace-nowrap">{{ line }}{{ i < lines.length - 1 ? ',' : '' }}</span>{{ ' ' }}</template>
            </address>
            <address v-else class="not-italic">
                <span v-for="line in lines" :key="line" class="block">{{ line }}</span>
            </address>
            <p class="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                <a :href="directionsUrl" target="_blank" rel="noopener" class="font-bold text-primary underline-offset-4 hover:underline">
                    {{ $t('pickup.directions') }}
                </a>
                <a v-if="phone" :href="`tel:${phone}`" class="inline-flex items-center gap-1 font-bold text-primary underline-offset-4 hover:underline">
                    <PhoneIcon class="size-3.5" aria-hidden="true" />
                    {{ $t('pickup.call', { phone }) }}
                </a>
            </p>
        </div>
    </div>
</template>
