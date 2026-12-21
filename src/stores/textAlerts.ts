import { ref } from 'vue'
import { defineStore } from 'pinia'
import { api, errorDetail, errorStatus } from '@/api'

// Why a signup failed; the component turns it into a translated message
export type TextAlertError = 'invalid' | 'tooMany' | 'failed'

// 10 digits, or 11 with a leading 1 (US numbers only, as the server expects)
export function isUsPhone(input: string) {
    const digits = input.replace(/\D/g, '')
    return digits.length === 10 || (digits.length === 11 && digits.startsWith('1'))
}

// "We're open" text signups. Either way the customer gets a text and must reply YES.
export const useTextAlertsStore = defineStore('textAlerts', () => {
    const loading = ref(false)
    const error = ref<TextAlertError | null>(null)
    const signedUp = ref(false)
    // Set by the order-page signup, so the page can say which number got the text
    const phoneLast4 = ref<string | null>(null)

    async function run(send: () => Promise<{ status: string, phone_last4?: string }>) {
        loading.value = true
        error.value = null

        try {
            const res = await send()
            phoneLast4.value = res.phone_last4 ?? null
            signedUp.value = true
        } catch(err) {
            if(errorStatus(err) === 429) {
                error.value = 'tooMany'
            } else if((errorDetail(err) as { code?: string } | undefined)?.code === 'invalid_phone') {
                error.value = 'invalid'
            } else {
                error.value = 'failed'
            }
        } finally {
            loading.value = false
        }
    }

    const signup = (phone: string, consentText: string) => run(() => api.textAlerts.signup(phone, consentText))

    const signupFromOrder = (sessionId: string, consentText: string) => run(() => api.textAlerts.signupFromOrder(sessionId, consentText))

    return { loading, error, signedUp, phoneLast4, signup, signupFromOrder }
})
