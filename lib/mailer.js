import { MS_GRAPH } from '../config/env.js'
import { COMPANY } from '../data/company.js'

const TOKEN_SAFETY_WINDOW_MS = 60_000
const REQUEST_TIMEOUT_MS = 10_000
const MAX_SEND_ATTEMPTS = 2

let cachedToken = null
let tokenExpiresAt = 0
let inFlightTokenPromise = null

const isPlaceholder = (val) => !val || /^your_/i.test(val) || /^placeholder/i.test(val)

/**
 * Escapes user-provided strings before embedding them in HTML emails (prevents HTML injection).
 */
export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Checks whether all required Microsoft Graph credentials are populated (non-placeholder).
 */
export function isGraphConfigured(cfg = MS_GRAPH) {
  if (process.env.MAIL_DRY_RUN === 'true' && cfg === MS_GRAPH) return false
  return Boolean(
    cfg &&
      !isPlaceholder(cfg.tenantId) &&
      !isPlaceholder(cfg.clientId) &&
      !isPlaceholder(cfg.clientSecret) &&
      !isPlaceholder(cfg.senderEmail)
  )
}

/**
 * Clears the cached OAuth2 access token (used on 401 refresh or tests).
 */
export function resetTokenCache() {
  cachedToken = null
  tokenExpiresAt = 0
  inFlightTokenPromise = null
}

/**
 * Fetches (and caches) an OAuth2 Client Credentials access token for Microsoft Graph.
 */
async function getGraphAccessToken(cfg = MS_GRAPH, fetchImpl = fetch) {
  const now = Date.now()
  if (cachedToken && now < tokenExpiresAt - TOKEN_SAFETY_WINDOW_MS) {
    return cachedToken
  }

  if (inFlightTokenPromise) {
    return inFlightTokenPromise
  }

  inFlightTokenPromise = (async () => {
    const tokenUrl = `https://login.microsoftonline.com/${encodeURIComponent(cfg.tenantId)}/oauth2/v2.0/token`
    const body = new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      scope: 'https://graph.microsoft.com/.default',
      grant_type: 'client_credentials',
    })

    const res = await fetchImpl(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })

    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.access_token) {
      throw new Error(`MS Graph OAuth error (${res.status}): ${data.error_description || data.error || 'Unable to acquire access token'}`)
    }

    const ttlMs = (Number(data.expires_in) || 3600) * 1000
    cachedToken = data.access_token
    tokenExpiresAt = Date.now() + ttlMs
    return cachedToken
  })()

  try {
    return await inFlightTokenPromise
  } finally {
    inFlightTokenPromise = null
  }
}

/**
 * Low-level Microsoft Graph `/users/{sender}/sendMail` sender with token refresh and transient retry.
 */
export async function sendGraphMail(
  { to, subject, htmlBody, replyTo = null, cc = [] },
  { cfg = MS_GRAPH, fetchImpl = fetch } = {}
) {
  const recipients = (Array.isArray(to) ? to : [to]).filter(Boolean)
  if (!recipients.length) {
    throw new Error('At least one recipient email address is required.')
  }

  if (!isGraphConfigured(cfg)) {
    console.log(`[mail] (dry-run) MS Graph not configured — would send "${subject}" to ${recipients.join(', ')}`)
    return { ok: true, dryRun: true, to: recipients, subject }
  }

  const message = {
    subject,
    body: {
      contentType: 'HTML',
      content: htmlBody,
    },
    toRecipients: recipients.map((address) => ({ emailAddress: { address } })),
  }

  if (cc && cc.length) {
    message.ccRecipients = cc.filter(Boolean).map((address) => ({ emailAddress: { address } }))
  }

  if (replyTo) {
    const replyList = Array.isArray(replyTo) ? replyTo : [replyTo]
    message.replyTo = replyList
      .filter(Boolean)
      .map((r) => (typeof r === 'string' ? { emailAddress: { address: r } } : { emailAddress: { address: r.email, name: r.name } }))
  }

  const sendUrl = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(cfg.senderEmail)}/sendMail`
  const payload = JSON.stringify({
    message,
    saveToSentItems: Boolean(cfg.saveToSentItems),
  })

  let lastError = null
  for (let attempt = 1; attempt <= MAX_SEND_ATTEMPTS; attempt++) {
    try {
      const token = await getGraphAccessToken(cfg, fetchImpl)
      const res = await fetchImpl(sendUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: payload,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })

      if (res.status === 202 || res.ok) {
        return { ok: true, dryRun: false, to: recipients, subject, status: res.status }
      }

      if (res.status === 401 && attempt < MAX_SEND_ATTEMPTS) {
        resetTokenCache()
        continue
      }

      const errText = await res.text().catch(() => '')
      lastError = new Error(`MS Graph sendMail failed (${res.status}): ${errText.slice(0, 400)}`)

      if ((res.status === 429 || res.status >= 500) && attempt < MAX_SEND_ATTEMPTS) {
        await new Promise((r) => setTimeout(r, 400 * attempt))
        continue
      }
      throw lastError
    } catch (err) {
      lastError = err
      if (attempt < MAX_SEND_ATTEMPTS && err.name !== 'AbortError') {
        await new Promise((r) => setTimeout(r, 400 * attempt))
        continue
      }
      throw lastError
    }
  }

  throw lastError
}

/**
 * Formats an email shell matching W&B Instruments visual standards.
 */
function wrapEmailLayout({ badge, title, bodyHtml, footerNote }) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
    <tr>
      <td style="height:4px;background:linear-gradient(90deg,#2a4c8f 0%,#1462ba 35%,#1fc0d4 65%,#f5a524 85%,#f26a21 100%);font-size:0;line-height:0;">&nbsp;</td>
    </tr>
    <tr>
      <td style="background:#16274F;padding:24px 28px;color:#ffffff;">
        <p style="margin:0;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#1FC0D4;font-weight:700;">${escapeHtml(badge)}</p>
        <h1 style="margin:8px 0 0;font-size:21px;line-height:1.3;font-weight:700;color:#ffffff;">${escapeHtml(title)}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 28px;font-size:15px;line-height:1.6;color:#1e293b;">
        ${bodyHtml}
      </td>
    </tr>
    <tr>
      <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 28px;font-size:12px;line-height:1.5;color:#64748b;">
        ${footerNote}
      </td>
    </tr>
  </table>
</body>
</html>`
}

/**
 * Builds the internal sales/lead notification email payload for W&B Instruments team.
 */
export function buildLeadNotificationEmail(enquiry) {
  const safeName = escapeHtml(enquiry.name)
  const safeCompany = escapeHtml(enquiry.company || 'Not specified')
  const safeEmail = escapeHtml(enquiry.email)
  const safePhone = escapeHtml(enquiry.phone || 'Not provided')
  const safeType = escapeHtml(enquiry.type || 'general')
  const safeSubject = escapeHtml(enquiry.subject || 'General website enquiry')
  const safeMessage = escapeHtml(enquiry.message).replace(/\r?\n/g, '<br />')
  const safeRef = escapeHtml(enquiry.ref)
  const safeLocale = escapeHtml(enquiry.locale || 'en-AU')
  const safeTime = escapeHtml(enquiry.at || new Date().toISOString())

  const subject = `[New Lead ${enquiry.ref}] ${enquiry.type || 'Enquiry'} — ${enquiry.name}${enquiry.company ? ` (${enquiry.company})` : ''}`

  const bodyHtml = `
    <p style="margin:0 0 18px;">A new enquiry was submitted via the <strong>Contact Us</strong> form on <strong>${escapeHtml(COMPANY.siteUrl)}</strong>. Reply directly to this email to respond to the customer.</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;font-size:14px;">
      <tr style="background:#f8fafc;"><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;width:165px;font-weight:600;color:#16274F;">Reference ID</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-family:monospace;font-weight:700;color:#0f766e;">${safeRef}</td></tr>
      <tr><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#16274F;">Full Name</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;">${safeName}</td></tr>
      <tr style="background:#f8fafc;"><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#16274F;">Company</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;">${safeCompany}</td></tr>
      <tr><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#16274F;">Email</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;"><a href="mailto:${safeEmail}" style="color:#1462ba;text-decoration:none;">${safeEmail}</a></td></tr>
      <tr style="background:#f8fafc;"><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#16274F;">Phone</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;">${safePhone}</td></tr>
      <tr><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#16274F;">Enquiry Type</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-transform:uppercase;font-family:monospace;">${safeType}</td></tr>
      <tr style="background:#f8fafc;"><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#16274F;">Topic / Subject</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;">${safeSubject}</td></tr>
      <tr><td style="padding:10px 14px;font-weight:600;color:#16274F;">Locale / Timestamp</td><td style="padding:10px 14px;font-size:12px;color:#475569;">${safeLocale} &middot; ${safeTime}</td></tr>
    </table>
    <div style="margin-top:20px;padding:16px;background:#f8fafc;border-left:4px solid #1fc0d4;border-radius:6px;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:#16274F;">Customer Message</p>
      <div style="font-size:14px;line-height:1.6;color:#0f172a;">${safeMessage}</div>
    </div>
  `

  const htmlBody = wrapEmailLayout({
    badge: 'Website Lead Alert',
    title: `New Enquiry Received (${enquiry.ref})`,
    bodyHtml,
    footerNote: `Dispatched automatically via Microsoft Graph API for ${escapeHtml(COMPANY.legalName)} · ${escapeHtml(COMPANY.addressLine)}.`,
  })

  return { subject, htmlBody }
}

/**
 * Builds the automated thank-you confirmation email sent back to the customer.
 */
export function buildThankYouEmail(enquiry) {
  const safeName = escapeHtml(enquiry.name)
  const safeRef = escapeHtml(enquiry.ref)
  const safeType = escapeHtml(enquiry.type || 'general')
  const safeSubject = escapeHtml(enquiry.subject || '')
  const safeMessage = escapeHtml(enquiry.message).replace(/\r?\n/g, '<br />')

  const subject = `Thank you for contacting W&B Instruments — Reference ${enquiry.ref}`

  const bodyHtml = `
    <p style="margin:0 0 14px;">Dear ${safeName},</p>
    <p style="margin:0 0 14px;">Thank you for reaching out to <strong>${escapeHtml(COMPANY.brand)}</strong>. We have received your enquiry and assigned it reference number <strong style="font-family:monospace;color:#16274F;">${safeRef}</strong>.</p>
    <p style="margin:0 0 20px;">One of our technical specialists in Kilsyth, Victoria will review your requirements and respond within <strong>${COMPANY.responseHours} hours</strong> (business days).</p>
    <div style="padding:16px 18px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
      <p style="margin:0 0 10px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:#16274F;">Summary of Your Enquiry</p>
      <p style="margin:0 0 6px;font-size:13px;"><strong>Enquiry Type:</strong> ${safeType}</p>
      ${safeSubject ? `<p style="margin:0 0 6px;font-size:13px;"><strong>Product / Topic:</strong> ${safeSubject}</p>` : ''}
      <p style="margin:8px 0 4px;font-size:13px;"><strong>Message:</strong></p>
      <div style="font-size:13px;line-height:1.55;color:#334155;">${safeMessage}</div>
    </div>
    <p style="margin:20px 0 0;">If your request is urgent, please call our engineering desk directly on <a href="tel:${escapeHtml(COMPANY.phone.replace(/[^\d+]/g, ''))}" style="color:#1462ba;font-weight:600;text-decoration:none;">${escapeHtml(COMPANY.phone)}</a> and quote reference <strong>${safeRef}</strong>.</p>
    <p style="margin:18px 0 0;">Kind regards,<br /><strong>${escapeHtml(COMPANY.brand)} Technical Team</strong></p>
  `

  const htmlBody = wrapEmailLayout({
    badge: 'Enquiry Confirmation',
    title: 'We Have Received Your Enquiry',
    bodyHtml,
    footerNote: `
      <strong>${escapeHtml(COMPANY.legalName)}</strong> · ABN ${escapeHtml(COMPANY.abn)} · ACN ${escapeHtml(COMPANY.acn)}<br />
      ${escapeHtml(COMPANY.addressLine)} · ${escapeHtml(COMPANY.phone)} · <a href="mailto:${escapeHtml(COMPANY.email)}" style="color:#1462ba;text-decoration:none;">${escapeHtml(COMPANY.email)}</a><br />
      ${escapeHtml(COMPANY.iso.standard)} Certified (${escapeHtml(COMPANY.iso.certificate)})
    `,
  })

  return { subject, htmlBody }
}

/**
 * Orchestrates sending both the internal sales lead notification and the customer thank-you email.
 * Uses Promise.allSettled so one transient delivery issue never blocks the other or crashes the form flow.
 */
export async function dispatchContactEmails(enquiry, opts = {}) {
  const cfg = opts.cfg || MS_GRAPH
  const fetchImpl = opts.fetchImpl || fetch

  const leadMail = buildLeadNotificationEmail(enquiry)
  const thankYouMail = buildThankYouEmail(enquiry)

  const targetRecipients = cfg.recipients && cfg.recipients.length ? cfg.recipients : [cfg.senderEmail || COMPANY.email]

  const [leadResult, thankYouResult] = await Promise.allSettled([
    sendGraphMail(
      {
        to: targetRecipients,
        subject: leadMail.subject,
        htmlBody: leadMail.htmlBody,
        replyTo: { email: enquiry.email, name: enquiry.name },
      },
      { cfg, fetchImpl }
    ),
    sendGraphMail(
      {
        to: enquiry.email,
        subject: thankYouMail.subject,
        htmlBody: thankYouMail.htmlBody,
        replyTo: cfg.replyTo || cfg.senderEmail || COMPANY.email,
      },
      { cfg, fetchImpl }
    ),
  ])

  if (leadResult.status === 'rejected') {
    console.error(`[mail] Lead notification email failed for ${enquiry.ref}:`, leadResult.reason?.message || leadResult.reason)
  } else if (!leadResult.value.dryRun) {
    console.info(`[mail] Lead notification sent via MS Graph for ${enquiry.ref} -> ${targetRecipients.join(', ')}`)
  }

  if (thankYouResult.status === 'rejected') {
    console.error(`[mail] Auto-reply thank-you email failed for ${enquiry.ref}:`, thankYouResult.reason?.message || thankYouResult.reason)
  } else if (!thankYouResult.value.dryRun) {
    console.info(`[mail] Automated thank-you email sent via MS Graph for ${enquiry.ref} -> ${enquiry.email}`)
  }

  return {
    lead: leadResult.status === 'fulfilled' ? leadResult.value : { ok: false, error: leadResult.reason?.message },
    thankYou: thankYouResult.status === 'fulfilled' ? thankYouResult.value : { ok: false, error: thankYouResult.reason?.message },
  }
}
