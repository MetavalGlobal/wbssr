import { Router } from 'express'
import {
  getLogin,
  postLogin,
  logout,
  getDashboard,
  apiCreateNews,
  apiUpdateNews,
  apiDeleteNews,
  apiToggleNewsPublish,
  apiCreateBlog,
  apiUpdateBlog,
  apiDeleteBlog,
  apiToggleBlogPublish,
  apiCreateJob,
  apiUpdateJob,
  apiDeleteJob,
  apiToggleJobActive,
  apiUploadImage,
  apiUpdateApplicationStatus,
  apiDeleteApplication,
  downloadApplicationResume,
} from '../controllers/adminController.js'
import { requireAdmin, verifyCsrf, noStoreAdmin } from '../middleware/auth.js'
import { adminLoginRateLimiter, adminApiRateLimiter } from '../middleware/rateLimit.js'

const router = Router()

// Ensure all /admin* responses are never cached and never indexed
router.use('/admin', noStoreAdmin)

// Rate-limit all /admin/api/* endpoints
router.use('/admin/api', adminApiRateLimiter)

// Public Auth routes (with strict brute-force rate limiting & CSRF verification)
router.get('/admin/login', getLogin)
router.post('/admin/login', adminLoginRateLimiter, verifyCsrf, postLogin)
router.all('/admin/logout', verifyCsrf, logout)

// Protected Dashboard
router.get('/admin', requireAdmin, getDashboard)

// Protected Editor.js Image Upload API
router.post('/admin/api/upload-image', requireAdmin, verifyCsrf, apiUploadImage)

// Protected News APIs
router.post('/admin/api/news', requireAdmin, verifyCsrf, apiCreateNews)
router.put('/admin/api/news/:id', requireAdmin, verifyCsrf, apiUpdateNews)
router.delete('/admin/api/news/:id', requireAdmin, verifyCsrf, apiDeleteNews)
router.post('/admin/api/news/:id/toggle', requireAdmin, verifyCsrf, apiToggleNewsPublish)

// Protected Blog APIs
router.post('/admin/api/blogs', requireAdmin, verifyCsrf, apiCreateBlog)
router.put('/admin/api/blogs/:id', requireAdmin, verifyCsrf, apiUpdateBlog)
router.delete('/admin/api/blogs/:id', requireAdmin, verifyCsrf, apiDeleteBlog)
router.post('/admin/api/blogs/:id/toggle', requireAdmin, verifyCsrf, apiToggleBlogPublish)

// Protected Job APIs
router.post('/admin/api/jobs', requireAdmin, verifyCsrf, apiCreateJob)
router.put('/admin/api/jobs/:id', requireAdmin, verifyCsrf, apiUpdateJob)
router.delete('/admin/api/jobs/:id', requireAdmin, verifyCsrf, apiDeleteJob)
router.post('/admin/api/jobs/:id/toggle', requireAdmin, verifyCsrf, apiToggleJobActive)

// Protected Job Application / Leads APIs
router.patch('/admin/api/applications/:id/status', requireAdmin, verifyCsrf, apiUpdateApplicationStatus)
router.delete('/admin/api/applications/:id', requireAdmin, verifyCsrf, apiDeleteApplication)
router.get('/admin/api/applications/:id/resume', requireAdmin, downloadApplicationResume)

export default router
