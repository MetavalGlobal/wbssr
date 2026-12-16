import { Router } from 'express'
import { getNews, getNewsArticleById } from '../controllers/newsController.js'

const router = Router()

router.get('/news', getNews)
router.get('/news/:id', getNewsArticleById)

export default router
