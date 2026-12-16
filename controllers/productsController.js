import { BRANDS, CATEGORIES, PRODUCTS, brandById, productById, solutionById } from '../data/catalog.js'
import { img } from '../lib/assets.js'
import { buildHead, organizationSchema, breadcrumbSchema, productSchema, serviceSchema } from '../lib/seo.js'
import { renderPage } from '../lib/render.js'

/**
 * Controller for Products catalogue with server-side filtering
 */
export function getProducts(req, res) {
  const { m, locale, lp } = res.locals
  const cat = CATEGORIES.some((c) => c.id === req.query.category) ? req.query.category : null
  const brand = BRANDS.some((b) => b.id === req.query.brand) ? req.query.brand : null
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : ''
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)

  const list = PRODUCTS.filter((p) => {
    if (cat && p.cat !== cat) return false
    if (brand && p.brand !== brand) return false
    if (!words.length) return true
    const c = m.products.items[p.id]
    const hay = [c.name, c.desc, c.measures, c.uses, brandById(p.brand).name].join(' ').toLowerCase()
    return words.every((w) => hay.includes(w))
  })

  const head = buildHead({ m, locale, pathname: '/products', title: m.products.title, description: m.products.intro })
  const crumbs = [[m.common.home, lp('/')], [m.products.title, lp('/products')]]

  renderPage(res, {
    name: 'products',
    head,
    jsonld: [organizationSchema(), breadcrumbSchema(crumbs)],
    extra: { cat, brand, q, list },
  })
}

/**
 * Controller for Single Product detail
 */
export function getProductById(req, res, next) {
  const { m, locale, lp } = res.locals
  const p = productById(req.params.id)
  if (!p) return next()

  const c = m.products.items[p.id]
  const brand = brandById(p.brand)
  const head = buildHead({ m, locale, pathname: `/products/${p.id}`, title: c.name, description: c.desc, image: p.image ? img(p.image).url : null })
  const crumbs = [[m.common.home, lp('/')], [m.products.title, lp('/products')], [m.categories[p.cat].name, lp(`/products?category=${p.cat}`)], [c.name]]
  const schema = productSchema({ name: c.name, description: c.desc, brandName: brand.name, category: m.categories[p.cat].name, url: lp(`/products/${p.id}`) })

  renderPage(res, {
    name: 'product',
    head,
    jsonld: [organizationSchema(), schema, breadcrumbSchema(crumbs)],
    extra: { p },
  })
}

/**
 * Controller for Solution detail (e.g. calibration-testing, temperature-measurement)
 */
export function getSolutionById(req, res, next) {
  const { m, locale, lp } = res.locals
  const s = solutionById(req.params.id)
  if (!s) return next()

  const c = m.solutions.items[s.id]
  const head = buildHead({ m, locale, pathname: `/solutions/${s.id}`, title: c.name, description: c.intro, image: img(s.image).url })
  const crumbs = [[m.common.home, lp('/')], [m.products.title, lp('/products')], [c.name]]
  const jsonld = [organizationSchema(), breadcrumbSchema(crumbs)]

  if (s.id === 'calibration-testing') {
    jsonld.push(serviceSchema({ name: c.name, description: m.services.items.calibration.text }))
  }

  renderPage(res, {
    name: 'solution',
    head,
    jsonld,
    extra: { s },
  })
}
