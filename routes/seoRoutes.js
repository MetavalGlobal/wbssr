import { Router } from 'express'
import { switchRegion, getRobots, getSitemap, getLlmsTxt, getLlmsFullTxt } from '../controllers/seoController.js'

const router = Router()

router.get('/region/:code', switchRegion)
router.get('/robots.txt', getRobots)
router.get('/sitemap.xml', getSitemap)
router.get('/llms.txt', getLlmsTxt)
router.get('/llms-full.txt', getLlmsFullTxt)

export default router
