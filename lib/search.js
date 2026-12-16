import { SOLUTIONS, PRODUCTS, BRANDS } from '../data/catalog.js'
import { INDUSTRIES } from '../data/industries.js'
import { BUSINESSES } from '../data/businesses.js'
import { RESOURCES } from '../data/site.js'
import { to } from '../data/routes.js'

const searchIndexCache = new Map()

/**
 * Build a flat search index from the content. Phase 1 covers the main entities;
 * Phase 2 expands this into the full combobox search in the header.
 */
export function buildIndex(m, locale = 'en-AU') {
  if (searchIndexCache.has(locale)) return searchIndexCache.get(locale)
  const entries = []
  const add = (type, title, text, href) => entries.push({ type, title, text: text || '', to: href })

  INDUSTRIES.forEach((i) => { const c = m.industries.items[i.id]; add('industry', c.name, c.summary, to.industry(i.id)) })
  SOLUTIONS.forEach((s) => { const c = m.solutions.items[s.id]; add('solution', c.name, c.short, to.solution(s.id)) })
  PRODUCTS.forEach((p) => { const c = m.products && m.products.items && m.products.items[p.id]; if (c) add('product', c.name, c.desc, to.product(p.id)) })
  BUSINESSES.forEach((b) => { const c = m.businesses.items[b.id]; add('business', c.name, c.short, to.business(b.id)) })
  BRANDS.forEach((b) => add('category', b.name, (m.brands[b.id] && m.brands[b.id].range.slice(0, 2).join(' · ')) || '', to.about('partners')))
  RESOURCES.forEach((r) => { const c = m.resources.items[r]; add('resource', c.name, c.short, to.resource(r)) })
  searchIndexCache.set(locale, entries)
  return entries
}

/** Case-insensitive, whitespace-tolerant substring ranking. */
export function search(index, query, limit = 10) {
  const q = String(query || '').trim().toLowerCase()
  if (!q) return []
  const terms = q.split(/\s+/)
  const scored = []
  for (const e of index) {
    const hay = (e.title + ' ' + e.text).toLowerCase()
    let score = 0
    for (const t of terms) {
      const idx = hay.indexOf(t)
      if (idx === -1) { score = -1; break }
      score += e.title.toLowerCase().indexOf(t) === 0 ? 3 : e.title.toLowerCase().includes(t) ? 2 : 1
    }
    if (score > 0) scored.push({ e, score })
  }
  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, limit).map((s) => s.e)
}
