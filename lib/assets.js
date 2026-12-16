import { readdirSync, existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
const imgDir = path.resolve(here, '..', 'public', 'assets', 'img')

/** Responsive-width variants per image, built by scripts/build-images.mjs (optional). base -> [{w,url}]. */
const RESPONSIVE = (() => {
  const f = path.resolve(here, '..', 'public', 'assets', 'img-manifest.json')
  try { if (existsSync(f)) return JSON.parse(readFileSync(f, 'utf8')) } catch { /* fall through */ }
  return {}
})()

/** name (no extension) -> public URL. Built once at startup by scanning the image folder. */
export const IMAGES = Object.fromEntries(
  readdirSync(imgDir)
    .filter((f) => /\.(webp|jpg|jpeg|png)$/i.test(f))
    .map((f) => [f.replace(/\.[^.]+$/, ''), `/assets/img/${f}`]),
)

/** Intrinsic sizes, so images reserve space before they load (prevents layout shift / CLS). */
export const DIMS = {
  'acoustical-measurement': [246, 361], sensortherm: [1000, 293], 'air-velocity-measurement': [181, 374], 'bsi-iso9001-fs604761': [156, 102],
  'calibration-lab': [480, 319], compare: [1200, 1500], 'data-logging': [180, 264], 'digital-displays': [553, 351], 'gauge-check-poster': [640, 640],
  giussani: [1000, 153], 'hero-poster': [1920, 1080], hero: [1200, 675], 'humidity-measurement': [554, 918], 'instrument-poster': [1600, 1000],
  'ir-calibration-sources': [517, 583], 'ir-glass': [776, 459], 'ir-metal': [698, 694], 'ir-non-metal': [661, 320], 'ir-high-speed': [794, 422],
  'ir-scanners': [450, 738], 'ir-controllers': [768, 409],
  'ir-temperature': [806, 737], 'light-measurement': [284, 322], 'loop-powered-displays': [323, 284], macro: [1200, 750], meteorological: [542, 918],
  microclimate: [302, 918], pipes: [1200, 750], senseca: [900, 224], status: [900, 234], tanks: [1200, 750], 'water-analysis': [485, 918],
  'photo-metals': [1200, 900], 'photo-glass': [1200, 800], 'photo-weather': [1200, 816],
  'business-forging': [1280, 800], 'business-casting': [1280, 800], 'business-flow': [1280, 800], 'business-valves': [1280, 800],
  'dry-block-calibrators': [544, 918], 'handheld-thermometers': [476, 918], 'pressure-measurement': [606, 918],
  'signal-conditioners': [765, 918], 'temperature-gauges': [575, 530], 'temperature-transmitters': [918, 739], 'thermal-comfort': [515, 918],
  'wb-logo-reversed': [480, 362], 'wb-logo-colour': [480, 362], 'wb-monogram-reversed': [160, 77],
  'ansh-chandhok': [768, 1024], 'christmas-hero-light': [1376, 768], 'christmas-hero-dark': [1376, 768],
}

const RENDERS = ['hero', 'hero-poster', 'macro', 'compare', 'pipes', 'tanks', 'instrument-poster', 'gauge-check-poster']
const BRAND_LOGOS = ['senseca', 'status', 'giussani', 'sensortherm']

export const isRender = (name) => RENDERS.includes(name)
export const isProductPhoto = (name) => !isRender(name) && !name.startsWith('photo-') && name !== 'calibration-lab' && !name.startsWith('wb-') && ![...BRAND_LOGOS, 'bsi-iso9001-fs604761', 'ansh-chandhok', 'christmas-hero-light', 'christmas-hero-dark'].includes(name)
export const isBrandLogo = (name) => BRAND_LOGOS.includes(name)

export const PHOTO_CREDITS = {
  'photo-metals': { by: 'C Paice', licence: 'CC BY-SA 3.0', source: 'https://commons.wikimedia.org/wiki/File:Induction_heating_of_bar.jpg' },
  'photo-glass': { by: 'Paul Harrison', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Glass-making_Electric_Furnace_1.jpg' },
  'photo-weather': { by: 'Scott Bauer, USDA', licence: 'Public domain', source: 'https://commons.wikimedia.org/wiki/File:Weather_Station_USDA.jpg' },
}

/** Full image descriptor for templates: url, width, height, srcset, and which label (if any) applies. */
export function img(name) {
  const url = IMAGES[name] || null
  const [w, h] = DIMS[name] || [undefined, undefined]
  const variants = RESPONSIVE[name]
  const srcset = variants && variants.length ? variants.map((v) => `${v.url} ${v.w}w`).join(', ') : null
  return { url, w, h, srcset, isPhoto: isProductPhoto(name), isRender: isRender(name), isBrandLogo: isBrandLogo(name), credit: PHOTO_CREDITS[name] || null }
}
