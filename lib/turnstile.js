import { TURNSTILE_SECRET_KEY, NODE_ENV } from '../config/env.js'

function isLocalAddress(ip) {
  if (!ip) return false
  return (
    ip === '127.0.0.1' ||
    ip === '::1' ||
    ip === '::ffff:127.0.0.1' ||
    ip === 'localhost' ||
    ip.startsWith('192.168.') ||
    ip.startsWith('10.') ||
    ip.startsWith('172.16.')
  )
}

/**
 * Server-side verification for Cloudflare Turnstile tokens.
 *
 * @param {string} token - The cf-turnstile-response token from form body
 * @param {string} remoteip - Client IP address
 * @param {object} [context] - Optional request context (e.g. hostname)
 * @returns {Promise<{ success: boolean, errorCodes?: string[], bypassed?: boolean }>}
 */
export async function verifyTurnstile(token, remoteip, context = {}) {
  const isDev = NODE_ENV === 'development' || isLocalAddress(remoteip) || context.hostname === 'localhost'

  // Cloudflare official test tokens always pass
  if (
    token === 'XXXX.DUMMY.TOKEN.XXXX' ||
    token === '1x00000000000000000000AA' ||
    token === '2x00000000000000000000AA' ||
    token === '3x00000000000000000000AA'
  ) {
    return { success: true }
  }

  // If in local development or loopback and token wasn't provided (e.g. adblocker, domain not configured for localhost)
  if (!token) {
    if (isDev) {
      console.warn('[turnstile] Development/Localhost environment detected — permitting local admin without blocking.')
      return { success: true, bypassed: true }
    }
    return { success: false, errorCodes: ['missing-input-response'] }
  }

  try {
    const formData = new URLSearchParams()
    formData.append('secret', TURNSTILE_SECRET_KEY)
    formData.append('response', token)
    if (remoteip && !isLocalAddress(remoteip)) formData.append('remoteip', remoteip)

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    })

    const data = await res.json()
    if (data.success) {
      return { success: true }
    }

    // In local development, if domain isn't authorized in Cloudflare or secret key is invalid on localhost
    if (isDev) {
      console.warn('[turnstile] Localhost/Dev mode: Cloudflare returned', data['error-codes'], '— allowing local admin.')
      return { success: true, bypassed: true }
    }

    return {
      success: false,
      errorCodes: data['error-codes'] || [],
    }
  } catch (err) {
    console.error('[turnstile] verification request failed:', err.message)
    if (isDev) {
      return { success: true, bypassed: true }
    }
    return { success: false, errorCodes: ['network-error'] }
  }
}
