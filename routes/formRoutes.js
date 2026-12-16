import express, { Router } from 'express'
import { getCareers, postCareers, getContact, postContact } from '../controllers/formsController.js'
import { formRateLimiter } from '../middleware/rateLimit.js'

const router = Router()

router.get('/careers', getCareers)
router.post('/careers', formRateLimiter, postCareers)

router.get('/contact', getContact)
router.post('/contact', formRateLimiter, express.urlencoded({ extended: false, limit: '64kb' }), postContact)

export default router
