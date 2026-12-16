import { RESOURCES } from '../data/site.js'
import { buildHead, organizationSchema, breadcrumbSchema } from '../lib/seo.js'
import { renderPage } from '../lib/render.js'

/**
 * Controller for Resources list
 */
export function getResources(req, res) {
  const { m, locale, lp } = res.locals
  const head = buildHead({ m, locale, pathname: '/resources', title: m.resources.title, description: m.resources.intro })
  const crumbs = [[m.common.home, lp('/')], [m.resources.title, lp('/resources')]]

  renderPage(res, {
    name: 'resources',
    head,
    jsonld: [organizationSchema(), breadcrumbSchema(crumbs)],
  })
}

/**
 * Controller for Single Resource detail
 */
export function getResourceById(req, res, next) {
  const { m, locale, lp } = res.locals
  if (!RESOURCES.includes(req.params.id)) return next()

  const id = req.params.id
  const c = m.resources.items[id]
  const head = buildHead({ m, locale, pathname: `/resources/${id}`, title: c.name, description: c.intro })
  const crumbs = [[m.common.home, lp('/')], [m.resources.title, lp('/resources')], [c.name]]

  renderPage(res, {
    name: 'resource',
    head,
    jsonld: [organizationSchema(), breadcrumbSchema(crumbs)],
    extra: { id },
  })
}
