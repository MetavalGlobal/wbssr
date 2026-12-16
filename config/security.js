import helmet from 'helmet'

function buildHelmet(isHttps, allowEmbed = false) {
  return helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'script-src': ["'self'", 'https://challenges.cloudflare.com'],
        'frame-src': ["'self'", 'https://challenges.cloudflare.com'],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:'],
        'font-src': ["'self'"],
        'connect-src': ["'self'", 'https://challenges.cloudflare.com'],
        'object-src': [allowEmbed ? "'self'" : "'none'"],
        'base-uri': ["'self'"],
        'frame-ancestors': [allowEmbed ? "'self'" : "'none'"],
        'form-action': ["'self'"],
        // Only emit upgrade-insecure-requests when actually served over HTTPS;
        // sending it over plain HTTP causes ERR_SSL_PROTOCOL_ERROR on IP/staging hosts.
        'upgrade-insecure-requests': isHttps ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: isHttps ? { policy: 'same-origin' } : false,
    crossOriginResourcePolicy: { policy: 'same-origin' },
    originAgentCluster: false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    hsts: isHttps ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
  })
}

const httpsSecurityHeaders = buildHelmet(true, false)
const httpSecurityHeaders = buildHelmet(false, false)
const httpsDocSecurityHeaders = buildHelmet(true, true)
const httpDocSecurityHeaders = buildHelmet(false, true)

/**
 * Protocol-aware security headers middleware so plain HTTP deployments (e.g. direct IP port 8788)
 * do not force HTTPS asset upgrades or trigger untrustworthy-origin COOP/OAC browser errors.
 */
export function securityHeaders(req, res, next) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https'
  if (req.path.startsWith('/assets/docs/')) {
    return (isHttps ? httpsDocSecurityHeaders : httpDocSecurityHeaders)(req, res, next)
  }
  return (isHttps ? httpsSecurityHeaders : httpSecurityHeaders)(req, res, next)
}

/**
 * Deny powerful browser features the website never utilizes (defence in depth).
 */
export function permissionsPolicy(_req, res, next) {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  next()
}

/**
 * Recursively strips dangerous prototype-pollution keys (__proto__, constructor, prototype)
 * from parsed request payloads.
 */
function stripDangerousKeys(obj) {
  if (!obj || typeof obj !== 'object') return obj
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) stripDangerousKeys(obj[i])
    return obj
  }
  for (const key of Object.keys(obj)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      delete obj[key]
    } else if (typeof obj[key] === 'object' && obj[key] !== null) {
      stripDangerousKeys(obj[key])
    }
  }
  return obj
}

/**
 * Input hardening middleware against prototype pollution and parameter pollution.
 */
export function sanitizeRequestInputs(req, _res, next) {
  if (req.body && typeof req.body === 'object') stripDangerousKeys(req.body)
  if (req.query && typeof req.query === 'object') stripDangerousKeys(req.query)
  next()
}
