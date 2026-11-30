// Generates PNG app icons from public/icon.svg. Run: npm run icons -w @mutawif/web
import sharp from 'sharp'
import { readFile } from 'node:fs/promises'

const svg = await readFile(new URL('../public/icon.svg', import.meta.url))
const out = (name) => new URL(`../public/${name}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')

for (const size of [192, 512]) {
  await sharp(svg).resize(size, size).png().toFile(out(`pwa-${size}.png`))
}
// Maskable: same art with safe-zone padding on an emerald background.
await sharp(svg).resize(410, 410).extend({ top: 51, bottom: 51, left: 51, right: 51, background: '#0F6B4F' }).png().toFile(out('pwa-maskable-512.png'))
await sharp(svg).resize(180, 180).png().toFile(out('apple-touch-icon.png'))
console.log('Icons written to public/')
