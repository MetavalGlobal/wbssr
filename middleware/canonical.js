/**
 * Canonical hygiene: redirects any path ending with a trailing slash (except '/')
 * to its non-slash counterpart via a 301 Permanent Redirect.
 */
export function canonicalHygiene(req, res, next) {
  if ((req.method === 'GET' || req.method === 'HEAD') && req.path !== '/' && req.path.endsWith('/')) {
    const query = req.url.slice(req.path.length)
    return res.redirect(301, req.path.replace(/\/+$/, '') + query)
  }
  next()
}
