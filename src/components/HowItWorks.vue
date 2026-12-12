<script setup lang="ts">
import { computed, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import { BellIcon, CreditCardIcon, FlameIcon } from '@lucide/vue'
import type { ServiceWindow } from '@/api'
import { useServiceStore } from '@/stores/service'
import CheckeredFlagIcon from './CheckeredFlagIcon.vue'
import PickupInfo from './PickupInfo.vue'

// "How it works" for visitors who arrive while the shop is closed: the open hero explains the
// batch, the order cap and pickup, but the closed card can't. `service` is the next service, when
// one is scheduled: its numbers fill in the chips, which are hidden when it isn't.
const props = defineProps<{ service: ServiceWindow | null }>()

const serviceStore = useServiceStore()
const { t } = useI18n()

interface Step { icon: Component, key: string, chip: string | null }

const chip = (key: string, n: number | undefined) => (n && n > 0 ? t(key, { n }, n) : null)

const steps = computed<Step[]>(() => [
    { icon: BellIcon, key: props.service ? 'notifyScheduled' : 'notify', chip: null },
    { icon: CreditCardIcon, key: 'order', chip: chip('howItWorks.chips.perOrder', props.service?.max_per_order) },
    { icon: CheckeredFlagIcon, key: 'sellout', chip: chip('howItWorks.chips.batch', props.service?.inventory_count) },
    { icon: FlameIcon, key: 'pickup', chip: null },
])
</script>

<template>
    <!-- The dashed outline sits outside the box (offset), so it frames the section without
         changing its layout; on phones the offset is smaller so it clears the 16px gutter -->
    <section
        aria-labelledby="how-it-works-title"
        data-test="how-it-works"
        class="rounded-3xl outline-2 outline-offset-8 outline-primary/45 outline-dashed sm:outline-offset-[14px]"
    >
        <div class="text-center">
            <h2 id="how-it-works-title" class="font-heading text-2xl font-bold text-foreground sm:text-[28px]">{{ $t('howItWorks.title') }}</h2>
            <p class="mx-auto mt-1.5 max-w-[46ch] text-balance text-[15px] leading-relaxed text-muted-foreground">{{ $t('howItWorks.intro') }}</p>
        </div>

        <ol class="mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-3.5">
            <li
                v-for="(step, i) in steps"
                :key="step.key"
                data-test="how-step"
                class="flex flex-col gap-2 rounded-[20px] border border-white/9 bg-card/60 px-5 py-[18px]"
            >
                <div class="flex items-center gap-3">
                    <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/7 text-primary" aria-hidden="true">
                        <component :is="step.icon" class="size-5" />
                    </span>
                    <span aria-hidden="true" class="flex size-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-white/30 text-[11px] font-extrabold text-foreground">{{ i + 1 }}</span>
                    <h3 class="font-heading text-[17px] font-bold text-foreground">{{ $t(`howItWorks.steps.${step.key}.title`) }}</h3>
                </div>
                <p class="text-sm leading-relaxed text-muted-foreground">{{ $t(`howItWorks.steps.${step.key}.body`) }}</p>
                <span
                    v-if="step.chip"
                    data-test="how-chip"
                    class="self-start rounded-lg border border-primary/40 px-2.5 py-0.5 text-xs font-bold text-primary"
                >{{ step.chip }}</span>
            </li>
        </ol>

        <!-- PickupInfo renders nothing without an address; skip its panel too -->
        <div v-if="serviceStore.shop?.address_line1" class="mt-3.5 rounded-[20px] border border-white/9 bg-card/60 px-5 py-4">
            <PickupInfo compact />
        </div>
    </section>
</template>
