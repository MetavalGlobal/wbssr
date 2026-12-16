import { businessById } from '../data/businesses.js'
import { img } from '../lib/assets.js'
import { buildHead, organizationSchema, breadcrumbSchema } from '../lib/seo.js'
import { renderPage } from '../lib/render.js'

/**
 * Controller for Businesses list
 */
export function getBusinesses(req, res) {
  const { m, locale, lp } = res.locals
  const head = buildHead({ m, locale, pathname: '/businesses', title: m.businesses.title, description: m.businesses.intro })
  const crumbs = [[m.common.home, lp('/')], [m.businesses.title, lp('/businesses')]]

  renderPage(res, {
    name: 'businesses',
    head,
    jsonld: [organizationSchema(), breadcrumbSchema(crumbs)],
  })
}

/**
 * Controller for Single Business detail
 */
export function getBusinessById(req, res, next) {
  const { m, locale, lp } = res.locals
  const b = businessById(req.params.id)
  if (!b) return next()

  const c = m.businesses.items[b.id]
  const head = buildHead({ m, locale, pathname: `/businesses/${b.id}`, title: c.name, description: c.overview, image: img(b.image).url })
  const crumbs = [[m.common.home, lp('/')], [m.businesses.title, lp('/businesses')], [c.name]]

  renderPage(res, {
    name: 'business',
    head,
    jsonld: [organizationSchema(), breadcrumbSchema(crumbs)],
    extra: { b },
  })
}
