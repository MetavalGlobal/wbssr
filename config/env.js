import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync, readFileSync, statSync } from 'node:fs'
import process from 'node:process'

const here = path.dirname(fileURLToPath(import.meta.url))
export const ROOT_DIR = path.resolve(here, '..')

// Automatically load .env file if it exists (native Node.js support)
const envPath = path.join(ROOT_DIR, '.env')
if (existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile(envPath)
  } catch (err) {
    console.warn('[env] Note: Could not load .env file:', err.message)
  }
}

export const PORT = Number(process.env.PORT ?? 8788)
export const HOST = process.env.HOST ?? '0.0.0.0'
export const NODE_ENV = process.env.NODE_ENV || 'development'
export const PROD = process.env.NODE_ENV === 'production'
export const TRUST_PROXY = process.env.TRUST_PROXY ?? 'loopback'

/**
 * Database & Session configuration - loaded from .env
 */
export const DB_HOST = process.env.DB_HOST || 'localhost'
export const DB_USER = process.env.DB_USER || 'root'
export const DB_PASSWORD = process.env.DB_PASSWORD || ''
export const DB_NAME = process.env.DB_NAME 
export const DB_PORT = Number(process.env.DB_PORT || 3306)
export const SESSION_SECRET = process.env.SESSION_SECRET 

/**
 * Cloudflare Turnstile keys - loaded from .env
 */
export const TURNSTILE_SITE_KEY = process.env.TURNSTILE_SITE_KEY
export const TURNSTILE_SECRET_KEY = process.env.TURNSTILE_SECRET_KEY

/**
 * Microsoft 365 / Graph API Mailer configuration - loaded from .env
 */
export const MS_GRAPH = {
  tenantId: (process.env.MS_GRAPH_TENANT_ID || '').trim(),
  clientId: (process.env.MS_GRAPH_CLIENT_ID || '').trim(),
  clientSecret: (process.env.MS_GRAPH_CLIENT_SECRET || '').trim(),
  senderEmail: (process.env.MS_GRAPH_SENDER_EMAIL || '').trim(),
  recipients: (process.env.MS_GRAPH_RECIPIENTS || process.env.MS_GRAPH_SENDER_EMAIL || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  replyTo: (process.env.MS_GRAPH_REPLY_TO || process.env.MS_GRAPH_SENDER_EMAIL || 'sales@wandbinstruments.com').trim(),
  saveToSentItems: process.env.MS_GRAPH_SAVE_TO_SENT !== 'false',
}

/**
 * Fingerprinted asset names (built by scripts/build-assets.mjs);
 * reloads automatically if public/asset-manifest.json is rebuilt without restarting Node.
 */
const MANIFEST_PATH = path.join(ROOT_DIR, 'public', 'asset-manifest.json')
const DEFAULT_ASSETS = { css: '/css/site.css', js: '/js/site.js', heroViewer: '/js/hero-viewer.js' }
let cachedManifestMtime = -1
let cachedAssets = DEFAULT_ASSETS

export function getAssets() {
  try {
    if (existsSync(MANIFEST_PATH)) {
      const mtime = statSync(MANIFEST_PATH).mtimeMs
      if (mtime !== cachedManifestMtime) {
        cachedAssets = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'))
        cachedManifestMtime = mtime
      }
      return cachedAssets
    }
  } catch {
    /* fallback to unhashed dev assets */
  }
  return DEFAULT_ASSETS
}

export const ASSETS = getAssets()
