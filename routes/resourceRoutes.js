import { Router } from 'express'
import { getResources, getResourceById } from '../controllers/resourcesController.js'

const router = Router()

router.get('/resources', getResources)
router.get('/resources/:id', getResourceById)

export default router
