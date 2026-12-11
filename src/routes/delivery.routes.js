import { Router } from 'express'
import { getDeliveries } from '../controllers/delivery.controller.js'

const router = Router()

router.get('/', getDeliveries)

export default router
