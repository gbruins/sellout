import { test, expect, type Page } from '@playwright/test'

// specs/006-product-images SC-004: a product whose picture can't be loaded shows a clean
// text-only card, never a broken-image icon. The API is stubbed, so no server is needed.
const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

function serviceState() {
    const now = new Date()
    const hour = 60 * 60 * 1000

    return {
        status: 'open',
        server_now: now.toISOString(),
        timezone: 'America/Los_Angeles',
        shop: null,
        service: {
            id: 's1',
            start_at: new Date(now.getTime() - hour).toISOString(),
            end_at: new Date(now.getTime() + hour).toISOString(),
            notes: null,
            inventory_count: 20,
            max_per_order: 4,
        },
        remaining: 20,
        menu: {
            id: 'm1',
            title: 'Tonight',
            description: null,
            products: [
                { id: 'p1', title: 'Margherita', description: null, base_price: 2200, image: 'https://storage.test/ok-card.webp', limited: true, available: true },
                { id: 'p2', title: 'Pepperoni', description: null, base_price: 2400, image: 'https://storage.test/deleted-card.webp', limited: true, available: true },
            ],
        },
        next_service: null,
    }
}

async function stubApi(page: Page) {
    await page.route(/\/services\/next\/realtime-token/, (route) => route.fulfill({ status: 404, json: { message: 'Not Found' } }))
    await page.route(/\/services\/next(\?|$)/, (route) => route.fulfill({ json: { data: serviceState() } }))
    await page.route('https://storage.test/ok-card.webp', (route) => route.fulfill({ contentType: 'image/png', body: PNG_1PX }))
    await page.route('https://storage.test/deleted-card.webp', (route) => route.fulfill({ status: 404, body: '' }))
}

test('a missing picture falls back to the text-only card, while a working one shows', async ({ page }) => {
    await stubApi(page)
    await page.goto('/')

    const margherita = page.locator('[data-slot="card"]', { hasText: 'Margherita' })
    const pepperoni = page.locator('[data-slot="card"]', { hasText: 'Pepperoni' })

    await expect(margherita.locator('img[data-test="product-image"]')).toHaveAttribute('alt', 'Margherita')
    await expect(pepperoni).toBeVisible()
    await expect(pepperoni.locator('img[data-test="product-image"]')).toHaveCount(0)
    await expect(pepperoni.locator('[data-slot="card-content"]')).toHaveClass(/pt-6/)
})
