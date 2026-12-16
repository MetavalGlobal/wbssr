import { Router } from 'express'
import { getBusinesses, getBusinessById } from '../controllers/businessesController.js'

const router = Router()

router.get('/businesses', getBusinesses)
router.get('/businesses/:id', getBusinessById)

export default router
