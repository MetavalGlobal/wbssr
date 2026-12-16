import crypto from 'node:crypto'

/**
 * Constant-time string comparison for CSRF tokens to prevent timing attacks.
 */
function safeTokenEquals(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

/**
 * Authentication and Authorization Middleware for Admin Panel
 */
export function requireAdmin(req, res, next) {
  if (req.session && req.session.adminId) {
    return next()
  }

  // Handle AJAX or JSON requests
  if (req.xhr || req.headers['content-type']?.includes('application/json') || req.headers.accept?.includes('application/json')) {
    return res.status(401).json({ success: false, error: 'Unauthorized. Please log in.' })
  }

  const target = encodeURIComponent(req.originalUrl || '/admin')
  return res.redirect(`/admin/login?redirect=${target}`)
}

/**
 * Prevent browser/proxy caching on sensitive admin routes.
 */
export function noStoreAdmin(_req, res, next) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  res.setHeader('Pragma', 'no-cache')
  res.setHeader('Expires', '0')
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive')
  next()
}

/**
 * Verify CSRF Token for form and API mutations
 */
export function verifyCsrf(req, res, next) {
  // Allow safe idempotent methods
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next()
  }

  const sessionToken = req.session ? req.session.csrfToken : null
  const submittedToken =
    req.headers['x-csrf-token'] ||
    req.body?._csrf ||
    req.query?._csrf

  if (!safeTokenEquals(sessionToken, submittedToken)) {
    console.warn(`[security] CSRF validation failed | ip=${req.ip} | method=${req.method} | path=${req.originalUrl}`)
    if (req.xhr || req.headers['content-type']?.includes('application/json') || req.headers.accept?.includes('application/json')) {
      return res.status(403).json({ success: false, error: 'Invalid or missing CSRF token' })
    }
    return res.status(403).send('Forbidden: CSRF validation failed')
  }

  next()
}
