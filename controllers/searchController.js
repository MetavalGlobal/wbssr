import { buildIndex, search as runSearch } from '../lib/search.js'
import { buildHead, organizationSchema } from '../lib/seo.js'
import { renderPage } from '../lib/render.js'

/**
 * Controller for Search page
 */
export function getSearch(req, res) {
  const { m, locale } = res.locals
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : ''
  const results = q ? runSearch(buildIndex(m, locale), q, 20) : []
  const head = buildHead({ m, locale, pathname: '/search', title: m.search.title, robots: 'noindex, follow' })

  renderPage(res, {
    name: 'search',
    head,
    jsonld: [organizationSchema()],
    extra: { q, results },
  })
}
