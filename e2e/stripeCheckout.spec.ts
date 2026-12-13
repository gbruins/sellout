import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { test, expect, type FrameLocator } from '@playwright/test'

// specs/004-multi-tenant-supabase T024: a real order, end to end. The storefront talks to a
// locally running strawberry-server, and payment goes through Stripe's embedded Checkout in
// test mode. Opt-in, because it needs the API running and reaches Stripe:
//
//   E2E_STRIPE=1 E2E_PORT=5180 npx playwright test stripeCheckout --project=chromium
//
// The server script makes a throwaway tenant with an open service and deletes it afterwards,
// so no real shop's data is touched. Its API key is swapped into the storefront's requests.
// E2E_SERVER_DIR points at strawberry-server (default: the sibling checkout, from the repo root).
// eslint-disable-next-line playwright/no-skipped-test -- opt-in: needs the local API and reaches Stripe
test.skip(!process.env.E2E_STRIPE, 'Set E2E_STRIPE=1 to run the real Stripe checkout test')

const SERVER_DIR = path.resolve(process.env.E2E_SERVER_DIR ?? '../strawberry-server')
// Postmark accepts and discards mail to this address, so the receipt email goes nowhere
const BILLING_EMAIL = 'test@blackhole.postmarkapp.com'

type Fixture = { tenantId: string, apiKey: string, pizzaTitle: string }
let fixture: Fixture | null = null

function runFixture(...args: string[]) {
    return execFileSync('node', ['--require', 'dotenv/config', 'scripts/e2eCheckoutFixture.js', ...args], { cwd: SERVER_DIR, encoding: 'utf8' })
}

test.beforeAll(() => {
    // The script's last JSON line is the fixture; anything before it is query logging
    const line = runFixture('setup').trim().split('\n').reverse().find((l) => l.startsWith('{"tenantId"'))
    if(!line) throw new Error('e2eCheckoutFixture.js setup printed no fixture')
    fixture = JSON.parse(line)
})

test.afterAll(() => {
    if(fixture) runFixture('teardown', fixture.tenantId)
})

test.use({ ignoreHTTPSErrors: true })

async function fillPayment(checkout: FrameLocator) {
    await checkout.locator('#email').fill(BILLING_EMAIL)
    await checkout.locator('#cardNumber').fill('4242424242424242')
    await checkout.locator('#cardExpiry').fill('12 / 34')
    await checkout.locator('#cardCvc').fill('123')
    await checkout.locator('#billingName').fill('E2E Shopper')

    const country = checkout.locator('#billingCountry')
    if(await country.isVisible()) await country.selectOption('US')
    await checkout.locator('#billingAddressLine1').fill('1 Market St')
    // Stripe offers address suggestions over the rest of the form; picking one fills city, state
    // and ZIP. Without suggestions, type them in.
    const suggestion = checkout.getByRole('option').filter({ hasText: 'San Francisco' }).first()
    try {
        await suggestion.click({ timeout: 5_000 })
    }
    catch {
        await checkout.locator('#billingAddressLine1').press('Escape')
        await checkout.locator('#billingLocality').fill('San Francisco')
        await checkout.locator('#billingPostalCode').fill('94105')
        await checkout.locator('#billingAdministrativeArea').selectOption('CA')
    }
    await expect(checkout.locator('#billingPostalCode')).not.toHaveValue('')

    await checkout.locator('#phoneNumber').fill('4155550123')

    // Saving to Link can add a verification step; a guest checkout keeps the run deterministic
    const saveToLink = checkout.getByRole('checkbox', { name: /Save my information/ })
    if(await saveToLink.isChecked().catch(() => false)) await saveToLink.uncheck()
}

test('a customer orders and pays with a test card, then sees their pickup code', async ({ page, browserName, baseURL }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- a live payment per browser adds nothing
    test.skip(browserName !== 'chromium', 'One browser is enough for a live Stripe run')
    test.setTimeout(120_000)
    const { apiKey, pizzaTitle } = fixture!

    // Every API call goes out as the fixture tenant's storefront
    await page.route(/\/api\/v1\//, (route) => route.continue({
        headers: { ...route.request().headers(), authorization: `Basic ${Buffer.from(`e2e:${apiKey}`).toString('base64')}` },
    }))

    await page.goto('/')
    await page.locator('[data-slot="card"]').filter({ hasText: pizzaTitle }).locator('[data-test="order"]').click()
    await expect(page.locator('[data-test="order-line"]').filter({ hasText: pizzaTitle })).toBeVisible()

    await page.goto('/cart')
    await page.locator('[data-test="pay"]').click()

    const checkout = page.frameLocator('[data-test="embedded-checkout"] iframe')
    await fillPayment(checkout)

    // Stripe returns to the server's STOREFRONT_URL, which locally may be another port or app,
    // so send that return to the storefront under test
    const storefront = new URL(baseURL!)
    await page.route(/\/order\/complete\?session_id=/, (route) => {
        const target = new URL(route.request().url())
        if(target.origin === storefront.origin) return route.continue()
        return route.fulfill({ status: 302, headers: { location: new URL(target.pathname + target.search, storefront).href } })
    })

    await checkout.getByRole('button', { name: 'Pay', exact: true }).click()
    await page.waitForURL((url) => url.origin === storefront.origin && url.pathname === '/order/complete', { timeout: 60_000 })
    expect(new URL(page.url()).searchParams.get('session_id')).toMatch(/^cs_test_/)

    await expect(page.locator('[data-test="pickup-code"]')).toHaveText(/^\s*\d+\s*$/, { timeout: 30_000 })
    await expect(page.locator('[data-test="order-items"]')).toContainText(pizzaTitle)
    await expect(page.locator('[data-test="ready-email"]')).toContainText(BILLING_EMAIL)
})
