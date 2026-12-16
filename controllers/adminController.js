import path from 'node:path'
import fs from 'node:fs'
import crypto from 'node:crypto'
import multer from 'multer'
import { ROOT_DIR, TURNSTILE_SITE_KEY } from '../config/env.js'
import { RESUMES_DIR } from '../lib/upload.js'
import { verifyTurnstile } from '../lib/turnstile.js'
import { adminLoginRateLimiter } from '../middleware/rateLimit.js'
import {
  verifyAdminCredentials,
  getAllNewsEvents,
  createNewsEvent,
  updateNewsEvent,
  deleteNewsEvent,
  toggleNewsEventPublish,
  getAllBlogPosts,
  createBlogPost,
  updateBlogPost,
  deleteBlogPost,
  toggleBlogPostPublish,
  getAllJobPostings,
  createJobPosting,
  updateJobPosting,
  deleteJobPosting,
  toggleJobPostingActive,
  getAllJobApplications,
  getJobApplicationById,
  updateJobApplicationStatus,
  deleteJobApplication,
  getJobApplicationsStats,
} from '../lib/db.js'

/**
 * GET /admin/login
 */
export function getLogin(req, res) {
  if (req.session && req.session.adminId) {
    return res.redirect('/admin')
  }
  const redirect = req.query.redirect || '/admin'
  res.render('pages/admin/login', {
    title: 'Admin Sign In | W&B Instruments',
    redirect,
    error: null,
    csrfToken: res.locals.csrfToken || req.session?.csrfToken || '',
    turnstileSiteKey: res.locals.turnstileSiteKey || TURNSTILE_SITE_KEY,
  })
}

/**
 * POST /admin/login
 */
export async function postLogin(req, res) {
  const { username, password, redirect, website } = req.body
  const target = redirect && redirect.startsWith('/') ? redirect : '/admin'
  const token = res.locals.csrfToken || req.session?.csrfToken || ''
  const siteKey = res.locals.turnstileSiteKey || TURNSTILE_SITE_KEY

  // Honeypot check: reject bot submissions silently
  if (website) {
    return res.status(400).render('pages/admin/login', {
      title: 'Admin Sign In | W&B Instruments',
      redirect: target,
      error: 'Invalid credentials. Please verify username and password.',
      csrfToken: token,
      turnstileSiteKey: siteKey,
    })
  }

  // Cloudflare Turnstile Verification
  const turnstileToken = req.body ? req.body['cf-turnstile-response'] : null
  const turnstileResult = await verifyTurnstile(turnstileToken, req.ip, { hostname: req.hostname })
  if (!turnstileResult.success) {
    return res.status(400).render('pages/admin/login', {
      title: 'Admin Sign In | W&B Instruments',
      redirect: target,
      error: 'Security verification failed. Please complete the security challenge.',
      csrfToken: token,
      turnstileSiteKey: siteKey,
    })
  }

  if (!username || !password) {
    return res.status(400).render('pages/admin/login', {
      title: 'Admin Sign In | W&B Instruments',
      redirect: target,
      error: 'Please enter both username and password.',
      csrfToken: token,
      turnstileSiteKey: siteKey,
    })
  }

  try {
    const admin = await verifyAdminCredentials(username.trim(), password)
    if (!admin) {
      console.warn(`[security] Failed admin login attempt | username=${String(username).trim()} | ip=${req.ip}`)
      return res.status(401).render('pages/admin/login', {
        title: 'Admin Sign In | W&B Instruments',
        redirect: target,
        error: 'Invalid credentials. Please verify username and password.',
        csrfToken: token,
        turnstileSiteKey: siteKey,
      })
    }

    // Reset login rate limit counter on successful authentication
    adminLoginRateLimiter.reset(req)
    console.info(`[security] Admin login succeeded | username=${admin.username} | ip=${req.ip}`)

    // Regenerate session ID on login to prevent session fixation attacks
    return req.session.regenerate((regenErr) => {
      if (regenErr) {
        console.error('[admin] Session regenerate error:', regenErr)
        return res.status(500).render('pages/admin/login', {
          title: 'Admin Sign In | W&B Instruments',
          redirect: target,
          error: 'Could not initialize secure session. Please retry.',
          csrfToken: token,
          turnstileSiteKey: siteKey,
        })
      }

      req.session.adminId = admin.id
      req.session.adminUser = admin.username
      req.session.csrfToken = crypto.randomBytes(32).toString('hex')

      return req.session.save((saveErr) => {
        if (saveErr) console.error('[admin] Session save error:', saveErr)
        return res.redirect(target)
      })
    })
  } catch (err) {
    console.error('[admin] Login error:', err)
    return res.status(500).render('pages/admin/login', {
      title: 'Admin Sign In | W&B Instruments',
      redirect: target,
      error: 'A server error occurred during authentication. Please retry.',
      csrfToken: token,
      turnstileSiteKey: siteKey,
    })
  }
}

/**
 * GET /admin/logout & POST /admin/logout
 */
export function logout(req, res) {
  req.session.destroy((err) => {
    if (err) console.error('[admin] Session destroy error:', err)
    res.redirect('/admin/login')
  })
}

/**
 * GET /admin (Dashboard)
 */
export async function getDashboard(req, res) {
  try {
    const activeTab = req.query.tab || 'applications'
    const statusFilter = req.query.status || 'all'
    const [news, blogs, jobs, applications, appStats] = await Promise.all([
      getAllNewsEvents({ publishedOnly: false }),
      getAllBlogPosts({ publishedOnly: false }),
      getAllJobPostings({ activeOnly: false }),
      getAllJobApplications({ status: statusFilter !== 'all' ? statusFilter : null }),
      getJobApplicationsStats(),
    ])

    res.render('pages/admin/dashboard', {
      title: 'Admin Operations Center | W&B Instruments',
      activeTab,
      news,
      blogs,
      jobs,
      applications,
      appStats,
      statusFilter,
      adminUser: req.session.adminUser || 'Admin',
    })
  } catch (err) {
    console.error('[admin] Dashboard load error:', err)
    res.status(500).send('Database error loading admin dashboard.')
  }
}

/**
 * NEWS & EVENTS API HANDLERS
 */
export async function apiCreateNews(req, res) {
  try {
    if (req.body && req.body.website) return res.status(400).json({ success: false, error: 'Bot submission detected' })
    const { title, slug, category, excerpt, content, image, author, event_date, is_published, meta_title, meta_description } = req.body
    if (!title) return res.status(400).json({ success: false, error: 'Title is required' })

    const result = await createNewsEvent({
      title,
      slug,
      category,
      excerpt,
      content,
      image,
      author,
      event_date: event_date || null,
      is_published: is_published === true || is_published === '1' || is_published === 'true',
      meta_title,
      meta_description,
    })

    return res.json({ success: true, item: result })
  } catch (err) {
    console.error('[admin] Create news error:', err)
    return res.status(500).json({ success: false, error: err.message })
  }
}

export async function apiUpdateNews(req, res) {
  try {
    if (req.body && req.body.website) return res.status(400).json({ success: false, error: 'Bot submission detected' })
    const id = Number(req.params.id)
    const { title, slug, category, excerpt, content, image, author, event_date, is_published, meta_title, meta_description } = req.body
    if (!title) return res.status(400).json({ success: false, error: 'Title is required' })

    const result = await updateNewsEvent(id, {
      title,
      slug,
      category,
      excerpt,
      content,
      image,
      author,
      event_date: event_date || null,
      is_published: is_published === true || is_published === '1' || is_published === 'true',
      meta_title,
      meta_description,
    })

    return res.json({ success: true, item: result })
  } catch (err) {
    console.error('[admin] Update news error:', err)
    return res.status(500).json({ success: false, error: err.message })
  }
}

export async function apiDeleteNews(req, res) {
  try {
    const id = Number(req.params.id)
    await deleteNewsEvent(id)
    return res.json({ success: true })
  } catch (err) {
    console.error('[admin] Delete news error:', err)
    return res.status(500).json({ success: false, error: err.message })
  }
}

export async function apiToggleNewsPublish(req, res) {
  try {
    const id = Number(req.params.id)
    await toggleNewsEventPublish(id)
    return res.json({ success: true })
  } catch (err) {
    console.error('[admin] Toggle news publish error:', err)
    return res.status(500).json({ success: false, error: err.message })
  }
}

/**
 * BLOG POSTS API HANDLERS
 */
export async function apiCreateBlog(req, res) {
  try {
    if (req.body && req.body.website) return res.status(400).json({ success: false, error: 'Bot submission detected' })
    const { title, slug, category, excerpt, content, image, author, reading_time, is_published, meta_title, meta_description } = req.body
    if (!title) return res.status(400).json({ success: false, error: 'Title is required' })

    const result = await createBlogPost({
      title,
      slug,
      category,
      excerpt,
      content,
      image,
      author,
      reading_time,
      is_published: is_published === true || is_published === '1' || is_published === 'true',
      meta_title,
      meta_description,
    })

    return res.json({ success: true, item: result })
  } catch (err) {
    console.error('[admin] Create blog error:', err)
    return res.status(500).json({ success: false, error: err.message })
  }
}

export async function apiUpdateBlog(req, res) {
  try {
    if (req.body && req.body.website) return res.status(400).json({ success: false, error: 'Bot submission detected' })
    const id = Number(req.params.id)
    const { title, slug, category, excerpt, content, image, author, reading_time, is_published, meta_title, meta_description } = req.body
    if (!title) return res.status(400).json({ success: false, error: 'Title is required' })

    const result = await updateBlogPost(id, {
      title,
      slug,
      category,
      excerpt,
      content,
      image,
      author,
      reading_time,
      is_published: is_published === true || is_published === '1' || is_published === 'true',
      meta_title,
      meta_description,
    })

    return res.json({ success: true, item: result })
  } catch (err) {
    console.error('[admin] Update blog error:', err)
    return res.status(500).json({ success: false, error: err.message })
  }
}

export async function apiDeleteBlog(req, res) {
  try {
    const id = Number(req.params.id)
    await deleteBlogPost(id)
    return res.json({ success: true })
  } catch (err) {
    console.error('[admin] Delete blog error:', err)
    return res.status(500).json({ success: false, error: err.message })
  }
}

export async function apiToggleBlogPublish(req, res) {
  try {
    const id = Number(req.params.id)
    await toggleBlogPostPublish(id)
    return res.json({ success: true })
  } catch (err) {
    console.error('[admin] Toggle blog publish error:', err)
    return res.status(500).json({ success: false, error: err.message })
  }
}

/**
 * JOB POSTINGS API HANDLERS
 */
export async function apiCreateJob(req, res) {
  try {
    if (req.body && req.body.website) return res.status(400).json({ success: false, error: 'Bot submission detected' })
    const { title, slug, department, location, type, experience, description, requirements, benefits, is_active, closing_date, meta_title, meta_description } = req.body
    if (!title) return res.status(400).json({ success: false, error: 'Title is required' })

    const result = await createJobPosting({
      title,
      slug,
      department,
      location,
      type,
      experience,
      description,
      requirements,
      benefits,
      is_active: is_active === true || is_active === '1' || is_active === 'true',
      closing_date: closing_date || null,
      meta_title,
      meta_description,
    })

    return res.json({ success: true, item: result })
  } catch (err) {
    console.error('[admin] Create job error:', err)
    return res.status(500).json({ success: false, error: err.message })
  }
}

export async function apiUpdateJob(req, res) {
  try {
    if (req.body && req.body.website) return res.status(400).json({ success: false, error: 'Bot submission detected' })
    const id = Number(req.params.id)
    const { title, slug, department, location, type, experience, description, requirements, benefits, is_active, closing_date, meta_title, meta_description } = req.body
    if (!title) return res.status(400).json({ success: false, error: 'Title is required' })

    const result = await updateJobPosting(id, {
      title,
      slug,
      department,
      location,
      type,
      experience,
      description,
      requirements,
      benefits,
      is_active: is_active === true || is_active === '1' || is_active === 'true',
      closing_date: closing_date || null,
      meta_title,
      meta_description,
    })

    return res.json({ success: true, item: result })
  } catch (err) {
    console.error('[admin] Update job error:', err)
    return res.status(500).json({ success: false, error: err.message })
  }
}

export async function apiDeleteJob(req, res) {
  try {
    const id = Number(req.params.id)
    await deleteJobPosting(id)
    return res.json({ success: true })
  } catch (err) {
    console.error('[admin] Delete job error:', err)
    return res.status(500).json({ success: false, error: err.message })
  }
}

export async function apiToggleJobActive(req, res) {
  try {
    const id = Number(req.params.id)
    await toggleJobPostingActive(id)
    return res.json({ success: true })
  } catch (err) {
    console.error('[admin] Toggle job active error:', err)
    return res.status(500).json({ success: false, error: err.message })
  }
}

/**
 * EDITOR.JS IMAGE UPLOADER
 */
const uploadsDir = path.join(ROOT_DIR, 'public', 'assets', 'uploads')
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true })
}

const imageStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg'
    const name = `upload-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`
    cb(null, name)
  },
})

const uploadEditorImageMiddleware = multer({
  storage: imageStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/image\/(jpeg|jpg|png|webp|gif|svg\+xml)/.test(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error('Only images (JPEG, PNG, WebP, GIF, SVG) are allowed'))
    }
  },
}).single('image')

export function apiUploadImage(req, res) {
  uploadEditorImageMiddleware(req, res, (err) => {
    if (err) {
      return res.status(400).json({ success: 0, error: err.message })
    }
    if (req.body && req.body.website) {
      return res.status(400).json({ success: 0, error: 'Bot detected' })
    }
    if (req.file) {
      return res.json({
        success: 1,
        file: {
          url: `/assets/uploads/${req.file.filename}`,
        },
      })
    }
    if (req.body && req.body.url) {
      return res.json({
        success: 1,
        file: {
          url: req.body.url,
        },
      })
    }
    return res.status(400).json({ success: 0, error: 'No image uploaded' })
  })
}

/**
 * JOB APPLICATIONS (LEADS) API HANDLERS
 */
export async function apiUpdateApplicationStatus(req, res) {
  try {
    const id = Number(req.params.id)
    const { status } = req.body
    if (!status) return res.status(400).json({ success: false, error: 'Status is required' })

    const ok = await updateJobApplicationStatus(id, status)
    if (!ok) return res.status(404).json({ success: false, error: 'Application not found or invalid status' })

    return res.json({ success: true, status })
  } catch (err) {
    console.error('[admin] Update app status error:', err)
    return res.status(500).json({ success: false, error: err.message })
  }
}

export async function apiDeleteApplication(req, res) {
  try {
    const id = Number(req.params.id)
    const app = await getJobApplicationById(id)
    if (!app) return res.status(404).json({ success: false, error: 'Application not found' })

    if (app.resume_filename) {
      const safeName = path.basename(app.resume_filename)
      const baseDir = path.resolve(RESUMES_DIR)
      const filePath = path.resolve(baseDir, safeName)
      if (filePath.startsWith(baseDir + path.sep) && fs.existsSync(filePath)) {
        try { fs.unlinkSync(filePath) } catch (e) { console.error('Failed to unlink resume:', e) }
      }
    }

    await deleteJobApplication(id)
    return res.json({ success: true })
  } catch (err) {
    console.error('[admin] Delete app error:', err)
    return res.status(500).json({ success: false, error: err.message })
  }
}

export async function downloadApplicationResume(req, res) {
  try {
    const id = Number(req.params.id)
    const app = await getJobApplicationById(id)
    if (!app || !app.resume_filename) {
      return res.status(404).send('Resume file not found for this applicant.')
    }

    const safeName = path.basename(app.resume_filename)
    const baseDir = path.resolve(RESUMES_DIR)
    const filePath = path.resolve(baseDir, safeName)
    if (!filePath.startsWith(baseDir + path.sep) || !fs.existsSync(filePath)) {
      return res.status(404).send('The requested resume file does not exist on the server.')
    }

    const downloadName = path.basename(app.resume_original_name || `resume-${app.ref || id}.pdf`)
    return res.download(filePath, downloadName)
  } catch (err) {
    console.error('[admin] Download resume error:', err)
    return res.status(500).send('Error downloading file.')
  }
}
