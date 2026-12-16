import { Router } from 'express'
import { getSupport, getAbout, getLegalDoc } from '../controllers/companyController.js'

const router = Router()

router.get('/support', getSupport)
router.get('/about', getAbout)
router.get('/legal/:id', getLegalDoc)

export default router
