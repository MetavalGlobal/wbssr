import en from '../data/content/en.js'
import { it } from '../data/content/it.js'
import { fr } from '../data/content/fr.js'
import { ja } from '../data/content/ja.js'
import { ar } from '../data/content/ar.js'

/**
 * Locale registry. English is the source and the fallback: each other locale is a partial
 * translation deep-merged over English, so any missing key renders in English automatically.
 * Brand, product, model and unit names stay in English; legal pages are English-only.
 *
 * URL strategy (SEO): English lives at the root (`/products`), each other locale under its own
 * prefix (`/it/products`, `/fr/…`, `/ja/…`, `/ar/…`). Prefixed URLs give each language its own
 * indexable address, paired with hreflang alternates.
 */
export const DEFAULT_LOCALE = 'en-AU'

export const LOCALES = [
  { code: 'en-AU', prefix: '', label: 'English', intl: 'en-AU', dir: 'ltr' },
  { code: 'it', prefix: 'it', label: 'Italiano', intl: 'it-IT', dir: 'ltr' },
  { code: 'fr', prefix: 'fr', label: 'Français', intl: 'fr-FR', dir: 'ltr' },
  { code: 'ja', prefix: 'ja', label: '日本語', intl: 'ja-JP', dir: 'ltr' },
  { code: 'ar', prefix: 'ar', label: 'العربية', intl: 'ar', dir: 'rtl' },
]

const SOURCES = { 'en-AU': en, it, fr, ja, ar }

/** Country/region is separate from language: it decides which market notice applies. */
export const DEFAULT_REGION = 'AU'
export const REGIONS = [
  { code: 'AU', served: true },
  { code: 'INT', served: false },
]

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x)

/** Deep-merge an override onto a base: objects merge recursively; arrays and primitives replace. */
function deepMerge(base, override) {
  if (override === undefined || override === null) return base
  if (!isObj(base) || !isObj(override)) return override
  const out = { ...base }
  for (const k of Object.keys(override)) out[k] = deepMerge(base[k], override[k])
  return out
}

const cache = new Map()

/** Resolve the full message object for a locale (English for anything the locale omits). */
export function messages(code = DEFAULT_LOCALE) {
  if (cache.has(code)) return cache.get(code)
  const src = SOURCES[code]
  const merged = !src || code === 'en-AU' ? en : deepMerge(en, src)
  cache.set(code, merged)
  return merged
}

export function localeDef(code = DEFAULT_LOCALE) {
  return LOCALES.find((l) => l.code === code) || LOCALES[0]
}

/** The locale whose prefix matches the first path segment, or null for the root (English). */
export function localeFromPrefix(segment) {
  return LOCALES.find((l) => l.prefix && l.prefix === segment) || null
}

/** Fill `{name}` placeholders, e.g. fmt('Call {phone}', { phone }). */
export function fmt(template, vars = {}) {
  return String(template).replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? String(vars[k]) : `{${k}}`))
}
