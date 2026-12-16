import { Router } from 'express'
import homeRoutes from './homeRoutes.js'
import industryRoutes from './industryRoutes.js'
import productRoutes from './productRoutes.js'
import businessRoutes from './businessRoutes.js'
import newsRoutes from './newsRoutes.js'
import blogRoutes from './blogRoutes.js'
import resourceRoutes from './resourceRoutes.js'
import companyRoutes from './companyRoutes.js'
import formRoutes from './formRoutes.js'
import searchRoutes from './searchRoutes.js'
import seoRoutes from './seoRoutes.js'
import adminRoutes from './adminRoutes.js'

const router = Router()

// Mount Admin panel routes
router.use(adminRoutes)

// Mount SEO and utility endpoints
router.use(seoRoutes)

// Mount content and feature routes
router.use(homeRoutes)
router.use(industryRoutes)
router.use(productRoutes)
router.use(businessRoutes)
router.use(newsRoutes)
router.use(blogRoutes)
router.use(resourceRoutes)
router.use(companyRoutes)
router.use(formRoutes)
router.use(searchRoutes)

export default router
