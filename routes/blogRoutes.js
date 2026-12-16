import { Router } from 'express'
import { getBlogs, getBlogPost } from '../controllers/blogController.js'

const router = Router()

router.get('/blog', getBlogs)
router.get('/blog/:slug', getBlogPost)

export default router
