import { industryById } from '../data/industries.js'
import { img } from '../lib/assets.js'
import { buildHead, organizationSchema, breadcrumbSchema } from '../lib/seo.js'
import { renderPage } from '../lib/render.js'

/**
 * Controller for Industries list
 */
export function getIndustries(req, res) {
  const { m, locale, lp } = res.locals
  const head = buildHead({ m, locale, pathname: '/industries', title: m.industries.title, description: m.industries.intro })
  const crumbs = [[m.common.home, lp('/')], [m.industries.title, lp('/industries')]]

  renderPage(res, {
    name: 'industries',
    head,
    jsonld: [organizationSchema(), breadcrumbSchema(crumbs)],
  })
}

/**
 * Controller for Single Industry detail
 */
export function getIndustryById(req, res, next) {
  const { m, locale, lp } = res.locals
  const ind = industryById(req.params.id)
  if (!ind) return next()

  const c = m.industries.items[ind.id]
  const head = buildHead({ m, locale, pathname: `/industries/${ind.id}`, title: c.name, description: c.overview, image: img(ind.image).url })
  const crumbs = [[m.common.home, lp('/')], [m.industries.title, lp('/industries')], [c.name]]

  renderPage(res, {
    name: 'industry',
    head,
    jsonld: [organizationSchema(), breadcrumbSchema(crumbs)],
    extra: { ind },
  })
}
