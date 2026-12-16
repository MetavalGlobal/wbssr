import { LEGAL_IDS } from '../data/site.js'
import { LEGAL_DOCS } from '../data/content/legal.js'
import { buildHead, organizationSchema, aboutPageSchema, breadcrumbSchema } from '../lib/seo.js'
import { renderPage } from '../lib/render.js'

/**
 * Controller for Support page
 */
export function getSupport(req, res) {
  const { m, locale, lp } = res.locals
  const head = buildHead({ m, locale, pathname: '/support', title: m.support.title, description: m.support.intro })
  const crumbs = [[m.common.home, lp('/')], [m.support.title, lp('/support')]]

  renderPage(res, {
    name: 'support',
    head,
    jsonld: [organizationSchema(), breadcrumbSchema(crumbs)],
  })
}

/**
 * Controller for About page
 */
export function getAbout(req, res) {
  const { m, locale, lp } = res.locals
  const head = buildHead({ m, locale, pathname: '/about', title: m.about.title, description: m.about.overview[0] })
  const crumbs = [[m.common.home, lp('/')], [m.nav.about, lp('/about')]]

  renderPage(res, {
    name: 'about',
    head,
    jsonld: [
      organizationSchema(),
      aboutPageSchema({ title: head.title, description: head.description, url: '/about' }),
      breadcrumbSchema(crumbs),
    ],
  })
}

/**
 * Controller for Legal document pages
 */
export function getLegalDoc(req, res, next) {
  const { m, locale, lp } = res.locals
  const id = req.params.id
  if (!LEGAL_IDS.includes(id) || !LEGAL_DOCS[id]) return next()

  const doc = LEGAL_DOCS[id]
  const head = buildHead({ m, locale, pathname: `/legal/${id}`, title: m.legal.titles[id], description: doc.lead })
  const crumbs = [[m.common.home, lp('/')], [m.legal.titles[id]]]

  renderPage(res, {
    name: 'legal',
    head,
    jsonld: [organizationSchema(), breadcrumbSchema(crumbs)],
    extra: { id, doc },
  })
}
