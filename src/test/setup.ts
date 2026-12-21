import { afterEach, vi } from 'vitest'
import { config } from '@vue/test-utils'
import { i18n } from '@/plugins/i18n'

// Components render their text with $t(), so every mounted component gets the real messages
config.global.plugins = [i18n]

// Components link with RouterLink (e.g. the policy links under every text opt-in); tests mount
// them without a router, so render a plain link to the same place
config.global.stubs = { RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }

afterEach(() => {
    vi.restoreAllMocks()
})
