import express from 'express'
import compression from 'compression'
import path from 'node:path'
import crypto from 'node:crypto'
import session from 'express-session'

import { ROOT_DIR, TRUST_PROXY, SESSION_SECRET } from './config/env.js'
import { securityHeaders, permissionsPolicy, sanitizeRequestInputs } from './config/security.js'
import { canonicalHygiene } from './middleware/canonical.js'
import { setupLocals } from './middleware/locals.js'
import { globalRateLimiter } from './middleware/rateLimit.js'
import { notFoundHandler, errorHandler } from './middleware/error.js'
import routes from './routes/index.js'

const app = express()

// Server engine configuration
app.disable('x-powered-by')
app.set('trust proxy', TRUST_PROXY)
app.set('view engine', 'ejs')
app.set('views', path.join(ROOT_DIR, 'views'))

// Security & Performance
app.use(securityHeaders)
app.use(permissionsPolicy)
app.use(compression())

// Body parsers & payload hardening
app.use(express.json({ limit: '2mb' }))
app.use(express.urlencoded({ extended: true, limit: '2mb' }))
app.use(sanitizeRequestInputs)
app.use(globalRateLimiter)

// Session setup
app.use(
  session({
    name: 'wb_session',
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: 'auto',
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000,
    },
  })
)

// Session & CSRF locals
app.use((req, res, next) => {
  if (req.session && !req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex')
  }
  res.locals.csrfToken = req.session ? req.session.csrfToken : ''
  res.locals.adminUser = req.session ? req.session.adminUser : null
  next()
})

// Static asset delivery with caching rules
app.use('/assets', express.static(path.join(ROOT_DIR, 'public', 'assets'), { maxAge: '30d' }))
app.use('/fonts', express.static(path.join(ROOT_DIR, 'public', 'fonts'), { immutable: true, maxAge: '1y' }))
app.use(
  express.static(path.join(ROOT_DIR, 'public'), {
    maxAge: '1h',
    setHeaders(res, filePath) {
      // Fingerprinted assets are cached immutably for 1 year
      if (/\.[0-9a-f]{8}\.(css|js)$/.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
      } else if (filePath.endsWith('admin.js')) {
        // Admin interactive scripts must never be stale
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
        res.setHeader('Pragma', 'no-cache')
        res.setHeader('Expires', '0')
      }
    },
  }),
)

// Canonical URL redirect (strip trailing slashes)
app.use(canonicalHygiene)

// Locale routing & template locals injection
app.use(setupLocals)

// Application routes
app.use(routes)

// Error handlers
app.use(notFoundHandler)
app.use(errorHandler)

export { app }
