import { buildHead, organizationSchema } from '../lib/seo.js'
import { renderPage } from '../lib/render.js'

/**
 * 404 Not Found handler.
 * Renders the localized 404 page with appropriate robots meta.
 */
export function notFoundHandler(req, res) {
  const { m, locale } = res.locals
  const head = buildHead({ m, locale, pathname: req.path, title: m.notFound.title, robots: 'noindex, follow' })
  res.status(404)
  renderPage(res, { name: '404', head, jsonld: [organizationSchema()] })
}

/**
 * Global 500 server error handler.
 */
export function errorHandler(err, _req, res, _next) {
  console.error('[server error]', err)
  res.status(500).type('text/plain').send('Something went wrong.')
}
