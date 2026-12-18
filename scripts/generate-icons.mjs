// Builds the favicon, apple-touch-icon, web app manifest icons and Open Graph share image in public/ from the brand
// mark (src/assets/sp-brandmark-light.svg, the footer logo) and the wordmark (sp-logo-white.svg).
// Rendering goes through headless Chromium (the @playwright/test dev dependency), so no image
// tooling is needed. Re-run after changing either SVG:  node scripts/generate-icons.mjs
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('..', import.meta.url))
const asset = (name) => readFile(`${root}src/assets/${name}`, 'utf8')
const out = (name) => `${root}public/${name}`

// Game Night palette (src/assets/main.css)
const BACKGROUND = '#12153a'
const PRIMARY = '#ffc93c'

// The brand mark's paths, stripped of the XML prolog and outer <svg>, so it can be nested
const brandmark = await asset('sp-brandmark-light.svg')
const MARK_VIEWBOX = brandmark.match(/viewBox="([^"]+)"/)[1]
const [, , MARK_W, MARK_H] = MARK_VIEWBOX.split(' ').map(Number)
const markInner = brandmark.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')

// Places the mark, `height` units tall, centered in a square of `size` units
function mark(size, height, fill = '#ffffff') {
    const width = (height * MARK_W) / MARK_H
    return `<svg x="${(size - width) / 2}" y="${(size - height) / 2}" width="${width}" height="${height}" viewBox="${MARK_VIEWBOX}" fill="${fill}">${markInner}</svg>`
}

// Browser tab icon: an indigo rounded tile, so the white mark reads on light and dark tab strips
const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<rect width="64" height="64" rx="14" fill="${BACKGROUND}"/>
${mark(64, 46)}
</svg>
`

// The home-screen icon: a full-bleed indigo square with the page's purple glow and the mark.
// iOS adds its own rounded corners and ignores transparency, so it is never transparent.
// `markHeight` is the mark's height as a share of the square.
function appIconSvg(size, markHeight) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">
<defs><radialGradient id="glow" cx="20%" cy="0%" r="90%">
<stop offset="0" stop-color="rgb(108 76 220)" stop-opacity="0.55"/><stop offset="1" stop-color="rgb(108 76 220)" stop-opacity="0"/>
</radialGradient></defs>
<rect width="${size}" height="${size}" fill="${BACKGROUND}"/>
<rect width="${size}" height="${size}" fill="url(#glow)"/>
${mark(size, size * markHeight)}
</svg>`
}

const APP_MARK = 112 / 180
// Android crops maskable icons to any shape inside a centered circle 80% of the icon wide,
// so the mark is kept well inside it
const MASKABLE_MARK = 0.44

const appleTouchSvg = appIconSvg(180, APP_MARK)

const wordmark = await asset('sp-logo-white.svg')

// 1200x630 link-preview card, using the same glows as the page body
const ogHtml = `<!doctype html><html><head>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@800&display=block">
<style>
html, body { margin: 0; }
body {
    width: 1200px; height: 630px; overflow: hidden;
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 44px;
    background:
        radial-gradient(900px 520px at 8% -10%, rgb(108 76 220 / 0.45), transparent 70%),
        radial-gradient(700px 500px at 100% 30%, rgb(214 42 110 / 0.18), transparent 70%),
        radial-gradient(800px 600px at 60% 110%, rgb(40 160 150 / 0.16), transparent 70%),
        ${BACKGROUND};
}
.logo { width: 820px; }
.logo svg { display: block; width: 100%; height: auto; }
p { margin: 0; font: 800 50px/1 Outfit, sans-serif; color: ${PRIMARY}; letter-spacing: -0.01em; }
</style></head><body>
<div class="logo">${wordmark.replace(/^<\?xml[^>]*>/, '')}</div>
<p>When they’re gone, they’re gone.</p>
</body></html>`

// Packs PNGs into one .ico. Each entry stores its PNG as-is, which every current browser reads.
function ico(pngs) {
    const header = Buffer.alloc(6)
    header.writeUInt16LE(1, 2) // type: icon
    header.writeUInt16LE(pngs.length, 4)
    let offset = 6 + 16 * pngs.length
    const entries = pngs.map(({ size, data }) => {
        const entry = Buffer.alloc(16)
        entry.writeUInt8(size >= 256 ? 0 : size, 0)
        entry.writeUInt8(size >= 256 ? 0 : size, 1)
        entry.writeUInt16LE(1, 4) // color planes
        entry.writeUInt16LE(32, 6) // bits per pixel
        entry.writeUInt32LE(data.length, 8)
        entry.writeUInt32LE(offset, 12)
        offset += data.length
        return entry
    })
    return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)])
}

const browser = await chromium.launch()
try {
    async function renderSvg(svg, size) {
        const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 })
        await page.setContent(
            `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
        )
        const png = await page.screenshot({ omitBackground: true })
        await page.close()
        return png
    }

    await writeFile(out('favicon.svg'), faviconSvg)
    await writeFile(out('apple-touch-icon.png'), await renderSvg(appleTouchSvg, 180))

    // Web app manifest icons (public/manifest.webmanifest)
    await writeFile(out('icon-192.png'), await renderSvg(appIconSvg(192, APP_MARK), 192))
    await writeFile(out('icon-512.png'), await renderSvg(appIconSvg(512, APP_MARK), 512))
    await writeFile(out('icon-maskable-512.png'), await renderSvg(appIconSvg(512, MASKABLE_MARK), 512))

    const icoSizes = [16, 32, 48]
    const icoPngs = await Promise.all(icoSizes.map(async (size) => ({ size, data: await renderSvg(faviconSvg, size) })))
    await writeFile(out('favicon.ico'), ico(icoPngs))

    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
    await page.setContent(ogHtml, { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: out('og-image.png') })
    await page.close()
} finally {
    await browser.close()
}

console.log('Wrote public/favicon.svg, favicon.ico, apple-touch-icon.png, icon-192.png, icon-512.png, icon-maskable-512.png, og-image.png')
