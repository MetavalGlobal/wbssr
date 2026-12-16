import { COMPANY, telHref, currentYear } from '../data/company.js'
import { to as baseTo } from '../data/routes.js'
import { mainNav, utilityNav, isActive } from '../data/nav.js'
import { BRANDS, SOLUTIONS, CATEGORIES, PRODUCTS, SERVICES, brandById, productById, solutionById } from '../data/catalog.js'
import { INDUSTRIES, industryById } from '../data/industries.js'
import { BUSINESSES, businessById, METAVAL_URL } from '../data/businesses.js'
import { RESOURCES, FOOTER_LEGAL, NEWS, NEWS_CATEGORIES, CATEGORY_IMAGE, newsById } from '../data/site.js'
import { messages, localeDef, localeFromPrefix, fmt, DEFAULT_LOCALE, LOCALES, REGIONS, DEFAULT_REGION } from '../lib/i18n.js'
import { img, IMAGES } from '../lib/assets.js'
import { icon } from '../lib/icons.js'
import { rich, formatDate, obfuscate } from '../lib/format.js'
import { renderRichContent } from '../lib/editorjs.js'
import { getAssets, TURNSTILE_SITE_KEY } from '../config/env.js'

function parseCookies(header) {
  const out = {}
  ;(header || '').split(';').forEach((p) => {
    const i = p.indexOf('=')
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim())
  })
  return out
}

function wrapTo(lp) {
  const out = {}
  for (const k of Object.keys(baseTo)) {
    out[k] = (...args) => lp(baseTo[k](...args))
  }
  return out
}

/**
 * Locale detection & shared template locals middleware.
 * Detects locale from the first path segment (e.g. /it/products -> 'it', path becomes '/products'),
 * configures locale-aware route helpers, and attaches standard helpers and data to res.locals.
 */
export function setupLocals(req, res, next) {
  const cookies = parseCookies(req.headers.cookie)

  // Locale from the first path segment; strip it so routers match clean paths in every language.
  const seg = req.path.split('/')[1]
  const def = localeFromPrefix(seg)
  const locale = def ? def.code : DEFAULT_LOCALE
  const prefix = def ? '/' + def.prefix : ''

  if (def) {
    const rest = req.url.slice(prefix.length) || '/'
    req.url = rest.startsWith('/') ? rest : '/' + rest
  }

  const m = messages(locale)
  const lp = (p) => (prefix ? prefix + (p === '/' ? '' : p) : p)
  const to = wrapTo(lp)

  const region = req.query.region === 'INT' || cookies['wb-region'] === 'INT' ? 'INT' : req.query.region === 'AU' || cookies['wb-region'] === 'AU' ? 'AU' : DEFAULT_REGION

  // For the language selector: this same page in each locale (path + query preserved)
  const pathOnly = req.path
  const qi = req.url.indexOf('?')
  const query = qi >= 0 ? req.url.slice(qi) : ''
  const localeLinks = LOCALES.map((l) => ({
    code: l.code,
    label: l.label,
    dir: l.dir,
    current: l.code === locale,
    href: ((l.prefix ? '/' + l.prefix : '') + (pathOnly === '/' ? '' : pathOnly) + query) || '/',
  }))
  const regionNext = encodeURIComponent((prefix || '') + (pathOnly === '/' ? '/' : pathOnly) + query)

  Object.assign(res.locals, {
    m,
    fmt,
    to,
    lp,
    img,
    icon,
    IMAGES,
    rich,
    formatDate,
    obfuscate,
    renderRichContent,
    assets: getAssets(),
    locale,
    prefix,
    localeDef: localeDef(locale),
    localeLinks,
    region,
    regionNext,
    REGIONS,
    COMPANY,
    telHref,
    currentYear,
    METAVAL_URL,
    mainNav,
    utilityNav,
    isActive,
    BRANDS,
    SOLUTIONS,
    CATEGORIES,
    PRODUCTS,
    SERVICES,
    INDUSTRIES,
    BUSINESSES,
    RESOURCES,
    NEWS,
    NEWS_CATEGORIES,
    CATEGORY_IMAGE,
    FOOTER_LEGAL,
    brandById,
    productById,
    solutionById,
    newsById,
    industryById,
    businessById,
    pathname: req.path,
    turnstileSiteKey: TURNSTILE_SITE_KEY,
  })

  next()
}
