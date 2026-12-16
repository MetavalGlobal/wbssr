import { COMPANY } from '../data/company.js'
import { INDUSTRIES } from '../data/industries.js'
import { SOLUTIONS, PRODUCTS, BRANDS } from '../data/catalog.js'
import { BUSINESSES } from '../data/businesses.js'
import { NEWS, RESOURCES, LEGAL_IDS } from '../data/site.js'
import { en } from '../data/content/en.js'
import { LOCALES, DEFAULT_LOCALE, localeDef } from '../lib/i18n.js'
import { getAllNewsEvents, getAllBlogPosts, getAllJobPostings } from '../lib/db.js'

/**
 * Switch the market/region notice. Sets a cookie and returns to previous page.
 */
export function switchRegion(req, res) {
  const code = req.params.code === 'INT' ? 'INT' : 'AU'
  res.cookie('wb-region', code, { maxAge: 31536000000, sameSite: 'lax', path: '/' })
  let next = typeof req.query.next === 'string' ? req.query.next : '/'
  if (!next.startsWith('/') || next.startsWith('//')) next = '/'
  res.redirect(next)
}

/**
 * GET /robots.txt
 * Balances search/Answer-Engine discovery (AEO/GEO) with strict admin/scraper protection.
 */
export function getRobots(_req, res) {
  res.type('text/plain; charset=utf-8').send([
    'User-agent: *',
    'Allow: /',
    'Disallow: /search',
    'Disallow: /region/',
    'Disallow: /admin/',
    'Disallow: /uploads/',
    '',
    '# Answer Engines & AI Search Retrieval Bots (permitted on public content)',
    'User-agent: OAI-SearchBot',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /uploads/',
    '',
    'User-agent: ChatGPT-User',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /uploads/',
    '',
    'User-agent: PerplexityBot',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /uploads/',
    '',
    'User-agent: Claude-SearchBot',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /uploads/',
    '',
    '# Block bulk unattributed scraper crawlers',
    'User-agent: CCBot',
    'Disallow: /',
    '',
    'User-agent: Bytespider',
    'Disallow: /',
    '',
    `Sitemap: ${COMPANY.siteUrl}/sitemap.xml`,
    `# LLM Discovery Index: ${COMPANY.siteUrl}/llms.txt`,
    '',
  ].join('\n'))
}

/**
 * GET /llms.txt (Standard llmstxt.org summary index for LLMs, ChatGPT, Claude & Perplexity)
 */
export function getLlmsTxt(_req, res) {
  const base = COMPANY.siteUrl
  const solutionLines = SOLUTIONS.map((s) => `- [${en.solutions.items[s.id]?.name || s.id}](${base}/solutions/${s.id}): ${en.solutions.items[s.id]?.short || ''}`)
  const industryLines = INDUSTRIES.map((i) => `- [${en.industries.items[i.id]?.name || i.id}](${base}/industries/${i.id}): ${en.industries.items[i.id]?.summary || ''}`)

  const doc = [
    `# ${COMPANY.brand} (${COMPANY.legalName})`,
    '',
    `> Australian supplier of portable and process measurement instrumentation and ISO 9001:2015 traceable calibration services, founded in ${COMPANY.founded} by ${COMPANY.founders.map((f) => f.name).join(' and ')} and based in ${COMPANY.address.locality}, ${COMPANY.address.region} ${COMPANY.address.postcode}, Australia.`,
    '',
    '## Company Facts & Credentials',
    `- Legal Entity: ${COMPANY.legalName}`,
    `- ABN: ${COMPANY.abn} | ACN: ${COMPANY.acn}`,
    `- Founded: ${COMPANY.founded} (Over four decades serving Australian industry, universities, and CSIRO)`,
    `- Co-Founding Directors: Jonathan Wolfe (Chartered Engineer, MIET; IR thermometry & food applications) and Sergio Bottarelli (Italian Navy-trained electronics technician; temperature, humidity & pressure)`,
    `- Quality Management: ${COMPANY.iso.standard} certified (Certificate ${COMPANY.iso.certificate})`,
    `- Calibration Scope: Workshop and on-site traceable calibration for temperature, pressure, humidity, and non-contact infrared pyrometers / thermal imaging up to 1700 °C`,
    `- Head Office: ${COMPANY.addressLine}`,
    `- Contact: ${COMPANY.phone} | ${COMPANY.email}`,
    '',
    '## Core Pages',
    `- [Home](${base}/): Instrumentation overview, calibration range, and technical FAQ`,
    `- [About Us](${base}/about): Company history since 1982, founding directors, capabilities, and industry footprint`,
    `- [All Products & Services](${base}/products): Complete catalogue across Sensortherm, Status Instruments, Senseca, and Giussani`,
    `- [Calibration & Testing](${base}/solutions/calibration-testing): Traceable Kilsyth workshop and on-site calibration services`,
    `- [Technical Support](${base}/support): Application advice and instrument selection (24-hour enquiry response)`,
    `- [News & Events](${base}/news): Company announcements and industry updates`,
    `- [Technical Blog](${base}/blog): Measurement guides and calibration engineering notes`,
    `- [Privacy Policy](${base}/legal/privacy): ABN/ACN disclosure and Australian Privacy Act 1988 (Cth) small-business status`,
    '',
    '## Solutions & Service Groups',
    ...solutionLines,
    '',
    '## Partner Manufacturers',
    ...BRANDS.map((b) => `- **${b.name}** (${en.brands[b.id]?.where || ''}): ${en.brands[b.id]?.does || ''}`),
    '',
    '## Industries Supported',
    ...industryLines,
    '',
    '## Extended Machine-Readable Context',
    `- [Full LLM Knowledge Dossier](${base}/llms-full.txt): Complete product ranges, FAQ answers, leadership bios, and recent published technical articles`,
    `- [XML Sitemap](${base}/sitemap.xml)`,
    '',
  ].join('\n')

  res.type('text/plain; charset=utf-8').set('Cache-Control', 'public, max-age=3600').send(doc)
}

/**
 * GET /llms-full.txt (Comprehensive single-source markdown dossier for RAG and Answer Engines)
 */
export async function getLlmsFullTxt(_req, res) {
  const base = COMPANY.siteUrl
  const [dbBlogs, dbNews] = await Promise.all([
    getAllBlogPosts({ publishedOnly: true }).catch(() => []),
    getAllNewsEvents({ publishedOnly: true }).catch(() => []),
  ])

  const doc = [
    `# ${COMPANY.legalName} — Comprehensive Knowledge Reference`,
    '',
    `Canonical Website: ${base}`,
    `ABN: ${COMPANY.abn} | ACN: ${COMPANY.acn} | Founded: ${COMPANY.founded}`,
    `Location: ${COMPANY.addressLine} | Phone: ${COMPANY.phone} | Email: ${COMPANY.email}`,
    `Quality Certification: ${COMPANY.iso.standard} (Certificate ${COMPANY.iso.certificate})`,
    `Australian Privacy Act 1988 Status: Annual turnover under A$3,000,000 (Small Business Operator under s 6D, voluntarily upholding APP-aligned data protection).`,
    '',
    '---',
    '',
    '## Company History & Leadership',
    ...en.about.overview,
    ...en.about.history,
    '',
    '### Co-Founding Directors',
    ...COMPANY.founders.map((f) => `- **${f.name} (${f.role})**: ${f.summary}`),
    '',
    '### Core Operations & Industry Footprint',
    en.about.operationsLead,
    ...en.about.operationsPillars.map((p) => `- **${p.h}**: ${p.p}`),
    en.about.footprintLead,
    ...en.about.footprintSectors.map((s) => `- **${s.h}**: ${s.p}`),
    '',
    '---',
    '',
    '## Product Catalogue',
    ...PRODUCTS.map((p) => {
      const item = en.products.items[p.id] || {}
      return `### ${item.name || p.id} (${base}/products/${p.id})\n- Brand: ${p.brand}\n- Description: ${item.desc || ''}\n- Plain Summary: ${item.plain || ''}\n- Measures: ${item.measures || ''}\n- Applications: ${item.uses || ''}`
    }),
    '',
    '---',
    '',
    '## Frequently Asked Questions (Verified Technical Answers)',
    ...en.home.faq.items.map((f) => `### Q: ${f.q}\nA: ${f.a}`),
    '',
    ...(dbBlogs.length ? [
      '---',
      '',
      '## Published Technical Blog Articles',
      ...dbBlogs.map((b) => `- [${b.title}](${base}/blog/${b.slug}): ${b.excerpt || ''}`),
      '',
    ] : []),
    ...(dbNews.length ? [
      '---',
      '',
      '## Published News & Events',
      ...dbNews.map((n) => `- [${n.title}](${base}/news/${n.slug}): ${n.excerpt || ''}`),
      '',
    ] : []),
  ].join('\n')

  res.type('text/plain; charset=utf-8').set('Cache-Control', 'public, max-age=3600').send(doc)
}

/**
 * GET /sitemap.xml
 * Generates dynamic sitemap for every indexable static and DB-backed route across every locale.
 */
export async function getSitemap(_req, res) {
  const today = new Date().toISOString().slice(0, 10)
  const [dbNews, dbBlogs, dbJobs] = await Promise.all([
    getAllNewsEvents({ publishedOnly: true }).catch(() => []),
    getAllBlogPosts({ publishedOnly: true }).catch(() => []),
    getAllJobPostings({ activeOnly: true }).catch(() => []),
  ])

  const newsSlugs = new Set([...NEWS.map((n) => n.id), ...dbNews.map((n) => n.slug).filter(Boolean)])
  const blogSlugs = dbBlogs.map((b) => b.slug).filter(Boolean)

  const paths = [
    '/',
    '/industries',
    '/products',
    '/businesses',
    '/news',
    '/blog',
    '/resources',
    '/support',
    '/about',
    '/careers',
    '/contact',
    ...INDUSTRIES.map((i) => `/industries/${i.id}`),
    ...SOLUTIONS.map((s) => `/solutions/${s.id}`),
    ...PRODUCTS.map((p) => `/products/${p.id}`),
    ...BUSINESSES.map((b) => `/businesses/${b.id}`),
    ...Array.from(newsSlugs).map((slug) => `/news/${slug}`),
    ...blogSlugs.map((slug) => `/blog/${slug}`),
    ...RESOURCES.map((r) => `/resources/${r}`),
    ...LEGAL_IDS.map((l) => `/legal/${l}`),
  ]

  const urlFor = (code, p) => {
    const pre = localeDef(code).prefix ? '/' + localeDef(code).prefix : ''
    return COMPANY.siteUrl + (p === '/' ? pre || '/' : pre + p)
  }

  const entries = []
  for (const p of paths) {
    const isEnglishOnly = p.startsWith('/legal') || p.startsWith('/blog/') || dbNews.some((n) => `/news/${n.slug}` === p)
    if (isEnglishOnly) {
      entries.push(`  <url>\n    <loc>${urlFor(DEFAULT_LOCALE, p)}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`)
      continue
    }
    for (const l of LOCALES) {
      const alts = LOCALES.map((a) => `    <xhtml:link rel="alternate" hreflang="${a.code === 'en-AU' ? 'en-au' : a.code}" href="${urlFor(a.code, p)}"/>`).join('\n')
      entries.push(`  <url>\n    <loc>${urlFor(l.code, p)}</loc>\n    <lastmod>${today}</lastmod>\n${alts}\n    <xhtml:link rel="alternate" hreflang="x-default" href="${urlFor(DEFAULT_LOCALE, p)}"/>\n  </url>`)
    }
  }

  if (dbJobs.length > 0) {
    entries.push(`  <url>\n    <loc>${COMPANY.siteUrl}/careers</loc>\n    <lastmod>${today}</lastmod>\n  </url>`)
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>`
  res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(xml)
}
