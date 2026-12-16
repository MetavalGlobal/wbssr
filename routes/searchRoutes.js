import { Router } from 'express'
import { getSearch } from '../controllers/searchController.js'
import { searchRateLimiter } from '../middleware/rateLimit.js'

const router = Router()

router.get('/search', searchRateLimiter, getSearch)

export default router
