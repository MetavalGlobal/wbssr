import { TURNSTILE_SITE_KEY } from '../config/env.js'

/**
 * In-memory sliding-window rate limiter for endpoints, auth brute-force protection, and anti-scraping.
 */
export function createRateLimiter(options = {}) {
  const windowMs = options.windowMs || 15 * 60 * 1000 // 15 minutes
  const max = options.max || 5
  const message = options.message || 'You have submitted too many requests recently. Please wait a few minutes before trying again.'
  const keyGenerator = options.keyGenerator || ((req) => req.ip || req.socket?.remoteAddress || 'unknown')
  const skip = options.skip || null
  const onLimitReached = options.onLimitReached || null

  const hits = new Map()

  // Clean expired timestamps every minute
  const interval = setInterval(() => {
    const now = Date.now()
    for (const [key, timestamps] of hits.entries()) {
      const valid = timestamps.filter((t) => now - t < windowMs)
      if (valid.length === 0) {
        hits.delete(key)
      } else {
        hits.set(key, valid)
      }
    }
  }, 60 * 1000)

  if (interval.unref) interval.unref()

  function rateLimitMiddleware(req, res, next) {
    if (skip && skip(req)) return next()

    const key = keyGenerator(req)
    const now = Date.now()

    const timestamps = (hits.get(key) || []).filter((t) => now - t < windowMs)

    if (timestamps.length >= max) {
      const resetTime = Math.max(1, Math.ceil((timestamps[0] + windowMs - now) / 1000))
      res.setHeader('Retry-After', resetTime)
      res.setHeader('RateLimit-Limit', max)
      res.setHeader('RateLimit-Remaining', 0)
      res.setHeader('RateLimit-Reset', resetTime)

      console.warn(`[security] Rate limit exceeded (${options.name || 'default'}) | key=${key} | path=${req.originalUrl}`)

      if (onLimitReached) {
        return onLimitReached(req, res, { resetTime, max, message })
      }

      if (req.xhr || req.headers['content-type']?.includes('application/json') || req.headers.accept?.includes('application/json')) {
        return res.status(429).json({
          success: false,
          error: message,
          retryAfterSeconds: resetTime,
        })
      }

      res.status(429)
      return res.send(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>Too Many Requests</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #0B0E14; color: #fff; text-align: center; padding: 20px; }
            .box { max-width: 480px; background: #16274F; padding: 36px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.15); box-shadow: 0 10px 25px rgba(0,0,0,0.5); }
            h1 { font-size: 22px; margin-top: 0; color: #1FC0D4; }
            p { font-size: 15px; line-height: 1.6; color: rgba(255,255,255,0.85); margin: 16px 0 24px; }
            a { display: inline-block; padding: 10px 22px; background: #1FC0D4; color: #16274F; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 15px; }
            a:hover { opacity: 0.9; }
          </style>
        </head>
        <body>
          <div class="box">
            <h1>Rate Limit Exceeded</h1>
            <p>${message}</p>
            <a href="javascript:history.back()">Go Back</a>
          </div>
        </body>
        </html>
      `)
    }

    timestamps.push(now)
    hits.set(key, timestamps)

    res.setHeader('RateLimit-Limit', max)
    res.setHeader('RateLimit-Remaining', Math.max(0, max - timestamps.length))

    next()
  }

  /** Reset recorded attempts for a request key (e.g. after a successful login). */
  rateLimitMiddleware.reset = function (req) {
    const key = keyGenerator(req)
    hits.delete(key)
  }

  return rateLimitMiddleware
}

/** Rate limiter for contact and careers form submissions: max 5 submissions per 15 minutes */
export const formRateLimiter = createRateLimiter({
  name: 'forms',
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many form submissions from your IP address. Please wait a few minutes before trying again.',
})

/** Rate limiter for search endpoint to prevent CPU DoS: max 60 queries per 1 minute */
export const searchRateLimiter = createRateLimiter({
  name: 'search',
  windowMs: 60 * 1000,
  max: 60,
  message: 'Search query rate limit exceeded. Please pause for a moment.',
})

/** Strict brute-force rate limiter for admin login: max 5 failed attempts per 15 minutes per IP */
export const adminLoginRateLimiter = createRateLimiter({
  name: 'admin-login',
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many login attempts from your IP address. Account protection is active.',
  onLimitReached(req, res, { resetTime }) {
    const mins = Math.max(1, Math.ceil(resetTime / 60))
    const redirect = req.body?.redirect && String(req.body.redirect).startsWith('/') ? req.body.redirect : '/admin'
    return res.status(429).render('pages/admin/login', {
      title: 'Admin Sign In | W&B Instruments',
      redirect,
      error: `Too many login attempts detected. For security, please wait ${mins} minute${mins > 1 ? 's' : ''} before trying again.`,
      csrfToken: res.locals.csrfToken || req.session?.csrfToken || '',
      turnstileSiteKey: res.locals.turnstileSiteKey || TURNSTILE_SITE_KEY,
    })
  },
})

/** Moderate rate limiter for Admin API routes: max 120 requests per minute per IP */
export const adminApiRateLimiter = createRateLimiter({
  name: 'admin-api',
  windowMs: 60 * 1000,
  max: 120,
  message: 'Too many admin API requests. Please slow down and try again shortly.',
})

/** Global anti-scraping & DoS rate limiter for dynamic pages (skips static assets): max 240 requests per minute per IP */
export const globalRateLimiter = createRateLimiter({
  name: 'global',
  windowMs: 60 * 1000,
  max: 240,
  message: 'Request volume limit reached. Please wait a minute before continuing.',
  skip: (req) => /\.(css|js|woff2|png|jpg|jpeg|webp|svg|ico|txt|xml)$/i.test(req.path) || req.path.startsWith('/vendor/') || req.path.startsWith('/assets/'),
})
