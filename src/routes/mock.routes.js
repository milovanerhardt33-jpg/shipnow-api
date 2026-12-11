import { Router } from 'express'
import {
  clearMocks,
  getMockCouriers,
  getMockDataset,
  getMockDeliveries,
  getMockOrders,
  getMockUsers,
  seedDataset,
  seedUsers
} from '../controllers/mock.controller.js'

const router = Router()

// Datos simulados (no se guardan)
router.get('/users', getMockUsers)
router.get('/couriers', getMockCouriers)
router.get('/orders', getMockOrders)
router.get('/deliveries', getMockDeliveries)
router.get('/dataset', getMockDataset)

// Carga controlada de datos de prueba en MongoDB
router.post('/seed', seedUsers)
router.post('/seed/dataset', seedDataset)
router.delete('/seed', clearMocks)

export default router
