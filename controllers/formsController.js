import fs from 'node:fs'
import { validateEnquiry, validateCareers } from '../lib/validate.js'
import { save, newRef } from '../lib/store.js'
import { buildHead, organizationSchema, breadcrumbSchema } from '../lib/seo.js'
import { renderPage } from '../lib/render.js'
import { verifyTurnstile } from '../lib/turnstile.js'
import { getAllJobPostings, createJobApplication } from '../lib/db.js'
import { uploadResume } from '../lib/upload.js'
import { dispatchContactEmails } from '../lib/mailer.js'

function renderCareersSuccess(res, ref) {
  const { m, locale, lp } = res.locals
  const head = buildHead({ m, locale, pathname: '/careers', title: m.form.sentTitle, robots: 'noindex, follow' })
  renderPage(res, {
    name: 'form-success',
    head,
    jsonld: [organizationSchema()],
    extra: { kind: 'careers', ref: ref || '', backHref: lp('/careers') },
  })
}

function renderContactSuccess(res, ref) {
  const { m, locale, lp } = res.locals
  const head = buildHead({ m, locale, pathname: '/contact', title: m.form.sentTitle, robots: 'noindex, follow' })
  renderPage(res, {
    name: 'form-success',
    head,
    jsonld: [organizationSchema()],
    extra: { kind: 'enquiry', ref: ref || '', backHref: lp('/contact') },
  })
}

/**
 * GET /careers
 */
export async function getCareers(req, res, next) {
  try {
    const { m, locale, lp } = res.locals
    const head = buildHead({ m, locale, pathname: '/careers', title: m.careers.title, description: m.careers.intro })
    const crumbs = [[m.common.home, lp('/')], [m.careers.title, lp('/careers')]]
    const jobs = await getAllJobPostings({ activeOnly: true })
    const role = req.query.role || null

    renderPage(res, {
      name: 'careers',
      head,
      jsonld: [organizationSchema(), breadcrumbSchema(crumbs)],
      extra: { values: {}, errors: {}, role, jobs },
    })
  } catch (err) {
    next(err)
  }
}

/**
 * POST /careers (handles CV upload and application form)
 */
export function postCareers(req, res) {
  uploadResume(req, res, async (uploadErr) => {
    const { m, locale } = res.locals
    const mapErrors = (raw) => Object.fromEntries(Object.entries(raw).map(([k, code]) => [k, m.form.errors[code] || code]))
    const { value, errors } = validateCareers(req.body, req.file)

    if (uploadErr) {
      if (uploadErr.code === 'LIMIT_FILE_SIZE') {
        errors.cv = 'cvSize'
      } else if (uploadErr.code === 'INVALID_FILE_TYPE') {
        errors.cv = 'cvType'
      } else {
        errors.cv = 'cvType'
      }
    }

    // Honeypot trap: if filled, silently treat as success and remove any uploaded file
    if (value.website) {
      if (req.file?.path && fs.existsSync(req.file.path)) {
        try { fs.unlinkSync(req.file.path) } catch {}
      }
      return renderCareersSuccess(res)
    }

    // Cloudflare Turnstile verification
    const turnstileToken = req.body ? req.body['cf-turnstile-response'] : null
    const turnstileResult = await verifyTurnstile(turnstileToken, req.ip, { hostname: req.hostname })
    if (!turnstileResult.success) {
      errors.turnstile = 'turnstile'
    }

    if (Object.keys(errors).length) {
      // Clean up orphaned upload file if validation failed
      if (req.file?.path && fs.existsSync(req.file.path)) {
        try { fs.unlinkSync(req.file.path) } catch {}
      }

      const head = buildHead({ m, locale, pathname: '/careers', title: m.careers.title, description: m.careers.intro })
      const jobs = await getAllJobPostings({ activeOnly: true }).catch(() => [])
      res.status(422)
      return renderPage(res, {
        name: 'careers',
        head,
        jsonld: [organizationSchema()],
        extra: { values: value, errors: mapErrors(errors), role: value.role || null, jobs },
      })
    }

    const ref = newRef('JOB')

    // Store in MySQL database for Admin Dashboard Leads
    try {
      await createJobApplication({
        ref,
        role: value.role || 'General Application',
        area: value.area || 'calibration',
        name: value.name,
        email: value.email,
        phone: value.phone || null,
        message: value.message || '',
        resume_filename: req.file ? req.file.filename : null,
        resume_original_name: req.file ? req.file.originalname : null,
        resume_size: req.file ? req.file.size : null,
        resume_mime: req.file ? req.file.mimetype : null,
        status: 'new',
        ip: req.ip,
      })
    } catch (dbErr) {
      console.error('[careers] Error saving job application to database:', dbErr)
    }

    // Save JSONL record as secondary backup
    const { website, ...record } = value
    save('careers', {
      ref,
      ...record,
      resume_filename: req.file ? req.file.filename : null,
      resume_original: req.file ? req.file.originalname : null,
      at: new Date().toISOString(),
      ip: req.ip,
    })

    console.log(`[careers] Application ${ref} received from ${value.email} (${req.file ? req.file.originalname : 'No file'})`)
    renderCareersSuccess(res, ref)
  })
}

/**
 * GET /contact
 */
export function getContact(req, res) {
  const { m, locale, lp } = res.locals
  const type = typeof req.query.type === 'string' ? req.query.type : ''
  const subject = typeof req.query.subject === 'string' ? req.query.subject : ''
  const head = buildHead({ m, locale, pathname: '/contact', title: m.contact.title, description: m.contact.intro })
  const crumbs = [[m.common.home, lp('/')], [m.contact.title, lp('/contact')]]

  renderPage(res, {
    name: 'contact',
    head,
    jsonld: [organizationSchema(), breadcrumbSchema(crumbs)],
    extra: { values: { type, subject }, errors: {} },
  })
}

/**
 * POST /contact (handles general enquiries)
 */
export async function postContact(req, res) {
  const { m, locale } = res.locals
  const mapErrors = (raw) => Object.fromEntries(Object.entries(raw).map(([k, code]) => [k, m.form.errors[code] || code]))
  const { value, errors } = validateEnquiry(req.body)

  // Honeypot trap: if filled, silently treat as success
  if (value.website) return renderContactSuccess(res)

  // Cloudflare Turnstile verification
  const turnstileToken = req.body ? req.body['cf-turnstile-response'] : null
  const turnstileResult = await verifyTurnstile(turnstileToken, req.ip, { hostname: req.hostname })
  if (!turnstileResult.success) {
    errors.turnstile = 'turnstile'
  }

  if (Object.keys(errors).length) {
    const head = buildHead({ m, locale, pathname: '/contact', title: m.contact.title, description: m.contact.intro })
    res.status(422)
    return renderPage(res, {
      name: 'contact',
      head,
      jsonld: [organizationSchema()],
      extra: { values: value, errors: mapErrors(errors) },
    })
  }

  const ref = newRef('WB')
  const { website, ...record } = value
  const submission = { ref, ...record, at: new Date().toISOString(), ip: req.ip }
  save('enquiries', submission)

  // Dispatch lead notification email + customer thank-you auto-reply via Microsoft Graph API
  await dispatchContactEmails(submission).catch((err) => {
    console.error(`[mail] Unexpected dispatch error for ${ref}:`, err)
  })

  renderContactSuccess(res, ref)
}
