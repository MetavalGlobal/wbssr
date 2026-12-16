import { buildHead, organizationSchema, faqSchema } from '../lib/seo.js'
import { renderPage } from '../lib/render.js'

/**
 * Controller for Homepage
 */
export function getHome(req, res) {
  const { m, locale } = res.locals
  const head = buildHead({ m, locale, pathname: '/' })
  renderPage(res, {
    name: 'home',
    head,
    jsonld: [organizationSchema(), faqSchema(m.home.faq.items)],
  })
}
