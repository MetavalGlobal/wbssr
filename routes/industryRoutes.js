import { Router } from 'express'
import { getIndustries, getIndustryById } from '../controllers/industriesController.js'

const router = Router()

router.get('/industries', getIndustries)
router.get('/industries/:id', getIndustryById)

export default router
