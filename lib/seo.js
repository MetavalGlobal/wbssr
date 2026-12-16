import { COMPANY } from '../data/company.js'
import { localeDef, LOCALES, DEFAULT_LOCALE } from './i18n.js'

const prefixOf = (code) => { const d = localeDef(code); return d.prefix ? '/' + d.prefix : '' }
/** Canonical URL for a page in a locale. The home page is the root ('/') in English and the bare prefix
 *  ('/it') in other locales — never a trailing slash, so it matches the non-redirecting URL. */
const localizedUrl = (code, pathname) => {
  const pre = prefixOf(code)
  if (pathname === '/') return COMPANY.siteUrl + (pre || '/')
  return COMPANY.siteUrl + pre + pathname
}

/** Sitewide fallback social-share image (landscape JPG) when a page supplies none. */
const DEFAULT_OG_IMAGE = '/assets/img/hero-poster.jpg'

/**
 * Central SEO builder. Every route passes through here, so a page can never ship
 * without a title, description, canonical URL and Open Graph tags. This is the main
 * reason the rebuild is server-rendered: crawlers receive the finished <head>, not an
 * empty shell that only fills in after JavaScript runs (the flaw in the React SPA).
 */

const abs = (pathname = '/') => COMPANY.siteUrl + (pathname === '/' ? '/' : pathname.replace(/\/$/, ''))

/**
 * Build the <head> data for a page.
 * @param {object} o
 * @param {object} o.m          resolved messages
 * @param {string} o.pathname   request path (no query)
 * @param {string} [o.title]    page title WITHOUT the brand suffix (null = home title)
 * @param {string} [o.description]
 * @param {string} [o.robots]   e.g. 'noindex, follow'
 * @param {string} [o.image]    absolute or site-relative OG image URL
 * @param {string} [o.ogType]   defaults to 'website'
 * @param {string} [o.locale]   locale code (default en-AU)
 */
export function buildHead({ m, pathname = '/', title, description, robots, image, ogType = 'website', locale = DEFAULT_LOCALE }) {
  const def = localeDef(locale)
  const key = pathname.replace(/\/$/, '') || '/'
  const override = m.seo && m.seo[key]

  const fullTitle = override?.title ?? (title ? title + m.meta.titleSuffix : m.meta.homeTitle)
  const desc = (override?.description ?? description ?? m.meta.homeDescription).slice(0, 300)
  const canonical = localizedUrl(locale, pathname)
  // Internal search results are never indexed.
  const robotsTag = robots ?? (pathname.startsWith('/search') ? 'noindex, follow' : null)
  const ogImage = image ? (image.startsWith('http') ? image : COMPANY.siteUrl + image) : COMPANY.siteUrl + DEFAULT_OG_IMAGE
  const ogLocale = def.intl.replace('-', '_')

  // hreflang alternates: every locale's URL for this page, plus x-default (English). Legal & Search results aren't alternated.
  const isEnglishOnly = pathname.startsWith('/legal')
  const alternates = (robotsTag && robotsTag.includes('noindex')) || isEnglishOnly
    ? []
    : [
        ...LOCALES.map((l) => ({ hreflang: l.code === 'en-AU' ? 'en-au' : l.code, href: localizedUrl(l.code, pathname) })),
        { hreflang: 'x-default', href: localizedUrl(DEFAULT_LOCALE, pathname) },
      ]

  return {
    title: fullTitle,
    description: desc,
    canonical,
    robots: robotsTag,
    ogType,
    ogTitle: fullTitle,
    ogDescription: desc,
    ogUrl: canonical,
    ogSiteName: m.meta.siteName,
    ogLocale,
    ogImage,
    alternates,
    lang: def.code,
    dir: def.dir,
    themeColor: '#16274F',
  }
}

/** Organization + LocalBusiness + WebSite + Founders graph, emitted on every page for Search & GEO/AEO. */
export function organizationSchema() {
  const u = COMPANY.siteUrl + '/'
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['Organization', 'LocalBusiness'],
        '@id': COMPANY.siteUrl + '/#organization',
        name: 'W&B Instruments',
        legalName: COMPANY.legalName,
        url: u,
        logo: COMPANY.siteUrl + '/favicon.png',
        foundingDate: String(COMPANY.founded || 1982),
        founder: (COMPANY.founders || []).map((f) => ({
          '@type': 'Person',
          name: f.name,
          jobTitle: f.role,
          description: f.summary,
          ...(f.credentials ? { hasCredential: f.credentials } : {}),
        })),
        identifier: [
          { '@type': 'PropertyValue', propertyID: 'ABN', value: COMPANY.abn },
          { '@type': 'PropertyValue', propertyID: 'ACN', value: COMPANY.acn },
        ],
        slogan: 'Precision Measurement. Expert Instrumentation. Trusted Calibration.',
        description:
          'W&B Instruments Pty Ltd (Est. 1982 by Jonathan Wolfe and Sergio Bottarelli) is an Australian supplier of measurement and process control instrumentation based in Kilsyth, Victoria, providing Sensortherm infrared pyrometers, Status Instruments displays and signal conditioning, Senseca (Delta OHM) environmental instruments, Giussani calibrators, and ISO 9001:2015 traceable calibration up to 1700 °C.',
        telephone: COMPANY.phone,
        email: COMPANY.email,
        address: {
          '@type': 'PostalAddress',
          streetAddress: COMPANY.address.street,
          addressLocality: COMPANY.address.locality,
          addressRegion: COMPANY.address.region,
          postalCode: COMPANY.address.postcode,
          addressCountry: 'AU',
        },
        contactPoint: [
          {
            '@type': 'ContactPoint',
            contactType: 'technical support and sales',
            telephone: COMPANY.phone,
            email: COMPANY.email,
            areaServed: 'AU',
            availableLanguage: ['English'],
          },
        ],
        areaServed: { '@type': 'Country', name: 'Australia' },
        sameAs: [COMPANY.linkedin, COMPANY.social?.instagram].filter(Boolean),
        hasCredential: { '@type': 'EducationalOccupationalCredential', credentialCategory: 'certification', name: 'ISO 9001:2015 quality management, certificate FS604761' },
        knowsAbout: ['Infrared pyrometry', 'Temperature measurement', 'Instrument calibration', 'Thermal imaging calibration', 'Humidity measurement', 'Pressure measurement', 'Process displays', 'Signal conditioning', 'Environmental monitoring', 'Food industry instrumentation', 'Mineral and metals processing'],
        brand: [
          { '@type': 'Brand', name: 'Sensortherm' },
          { '@type': 'Brand', name: 'Status Instruments' },
          { '@type': 'Brand', name: 'Senseca (Delta OHM)' },
          { '@type': 'Brand', name: 'Giussani' },
        ],
      },
      {
        '@type': 'WebSite',
        '@id': COMPANY.siteUrl + '/#website',
        url: u,
        name: 'W&B Instruments',
        inLanguage: 'en-AU',
        publisher: { '@id': COMPANY.siteUrl + '/#organization' },
        potentialAction: {
          '@type': 'SearchAction',
          target: COMPANY.siteUrl + '/search?q={search_term_string}',
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  }
}

/** AboutPage schema linking the organizational entity, founders, and ISO certification for GEO/AEO. */
export function aboutPageSchema({ title, description, url = '/about' }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    name: title,
    description,
    url: COMPANY.siteUrl + url,
    inLanguage: 'en-AU',
    mainEntity: { '@id': COMPANY.siteUrl + '/#organization' },
    about: { '@id': COMPANY.siteUrl + '/#organization' },
    mentions: [
      { '@type': 'Organization', name: 'CSIRO' },
      { '@type': 'Organization', name: 'Status Instruments' },
      { '@type': 'Organization', name: 'Senseca' },
      { '@type': 'Organization', name: 'Sensortherm' },
      { '@type': 'Organization', name: 'Giussani' },
    ],
  }
}

/** FAQPage schema from a list of {q, a}. Used on the home page's common-questions section. */
export function faqSchema(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((it) => ({ '@type': 'Question', name: it.q, acceptedAnswer: { '@type': 'Answer', text: it.a } })),
  }
}

/** Product schema for a product/range detail page. Describes what is visible; price on request. */
export function productSchema({ name, description, brandName, category, url }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    description,
    category,
    url: COMPANY.siteUrl + url,
    brand: { '@type': 'Brand', name: brandName },
    manufacturer: { '@type': 'Organization', name: brandName },
    seller: { '@type': 'Organization', name: COMPANY.brand, url: COMPANY.siteUrl },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'AUD',
      price: '0.00',
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        priceType: 'https://schema.org/InvoicePrice',
        name: 'Price on request / quote',
      },
      availability: 'https://schema.org/InStock',
      url: COMPANY.siteUrl + url,
    },
  }
}

/** NewsArticle schema for a news article page. */
export function articleSchema({ title, description, datePublished, author, image, url }) {
  const s = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: title,
    description,
    url: COMPANY.siteUrl + url,
    publisher: { '@type': 'Organization', name: COMPANY.brand, logo: { '@type': 'ImageObject', url: COMPANY.siteUrl + '/favicon.png' } },
  }
  if (datePublished) s.datePublished = datePublished
  if (author) s.author = { '@type': 'Person', name: author }
  if (image) s.image = image.startsWith('http') ? image : COMPANY.siteUrl + image
  return s
}

/** BlogPosting schema for a technical blog post page. */
export function blogPostingSchema({ title, description, datePublished, dateModified, author, image, url }) {
  const s = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: title,
    description,
    url: COMPANY.siteUrl + url,
    publisher: { '@type': 'Organization', name: COMPANY.brand, logo: { '@type': 'ImageObject', url: COMPANY.siteUrl + '/favicon.png' } },
  }
  if (datePublished) s.datePublished = datePublished
  if (dateModified) s.dateModified = dateModified
  if (author) s.author = { '@type': 'Person', name: author }
  if (image) s.image = image.startsWith('http') ? image : COMPANY.siteUrl + image
  return s
}

/** Service schema for the calibration page. */
export function serviceSchema({ name, description }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name,
    serviceType: 'Instrument calibration',
    description,
    provider: { '@type': 'Organization', name: COMPANY.brand, url: COMPANY.siteUrl, telephone: COMPANY.phone },
    areaServed: { '@type': 'Country', name: 'Australia' },
    availableChannel: { '@type': 'ServiceChannel', serviceUrl: COMPANY.siteUrl + '/contact?type=calibration', servicePhone: COMPANY.phone },
  }
}

/** BreadcrumbList schema from [[name, path], …] (path optional for the current page). */
export function breadcrumbSchema(trail) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(([name, path], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      ...(path ? { item: abs(path) } : {}),
    })),
  }
}
