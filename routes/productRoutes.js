import { Router } from 'express'
import { getProducts, getProductById, getSolutionById } from '../controllers/productsController.js'

const router = Router()

router.get('/products', getProducts)
router.get('/products/:id', getProductById)
router.get('/solutions/:id', getSolutionById)

export default router
