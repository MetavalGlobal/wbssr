/**
 * Responsive images. For each content photo in public/assets/img, generate smaller WebP widths and record
 * them in public/assets/img-manifest.json. The image partial then emits a `srcset`, so phones download a
 * ~480px image instead of a full-resolution one. Optional build step: `npm run images` (needs `sharp`).
 * The site works fine without it — `lib/assets.js` falls back to the single source image when no manifest.
 */
import sharp from 'sharp'
import { readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'img')
const WIDTHS = [480, 960]
// Logos, the certification mark and already-small brand marks are left alone.
const SKIP = /^(wb-|sensortherm|status|senseca|giussani|bsi-)/

const files = readdirSync(dir).filter((f) => /\.(webp|jpg|jpeg|png)$/i.test(f) && !/-\d+w\.webp$/.test(f))
const manifest = {}

for (const file of files) {
  const base = file.replace(/\.[^.]+$/, '')
  if (SKIP.test(base)) continue
  const src = path.join(dir, file)
  let meta
  try { meta = await sharp(src).metadata() } catch { continue }
  const variants = []
  for (const w of WIDTHS) {
    if (meta.width && meta.width > w + 40) {
      const out = `${base}-${w}w.webp`
      await sharp(src).resize({ width: w }).webp({ quality: 78 }).toFile(path.join(dir, out))
      variants.push({ w, url: `/assets/img/${out}` })
    }
  }
  if (variants.length) {
    variants.push({ w: meta.width, url: `/assets/img/${file}` })
    manifest[base] = variants.sort((a, b) => a.w - b.w)
  }
}

writeFileSync(path.join(dir, '..', 'img-manifest.json'), JSON.stringify(manifest, null, 0) + '\n')
console.log(`[images] generated responsive widths for ${Object.keys(manifest).length} images`)
