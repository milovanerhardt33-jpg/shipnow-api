import { HTTP_STATUS } from '../constants/index.js'
import { mockService } from '../services/mock.service.js'

// Controller del módulo de mocking: lee la query, llama al Service y responde.
// Los GET devuelven datos simulados SIN guardarlos; los POST/DELETE sí tocan la base.

export const getMockUsers = (req, res) => {
  res.status(HTTP_STATUS.OK).json(mockService.generateUsers(req.query))
}

export const getMockCouriers = (req, res) => {
  res.status(HTTP_STATUS.OK).json(mockService.generateCouriers(req.query))
}

export const getMockOrders = (req, res) => {
  res.status(HTTP_STATUS.OK).json(mockService.generateOrders(req.query))
}

export const getMockDeliveries = (req, res) => {
  res.status(HTTP_STATUS.OK).json(mockService.generateDeliveries(req.query))
}

export const getMockDataset = (req, res) => {
  res.status(HTTP_STATUS.OK).json(mockService.generateDataset(req.query))
}

export const seedUsers = async (req, res) => {
  const result = await mockService.seedUsers(req.query)
  res.status(HTTP_STATUS.CREATED).json(result)
}

export const seedDataset = async (req, res) => {
  const result = await mockService.seedDataset(req.query)
  res.status(HTTP_STATUS.CREATED).json(result)
}

export const clearMocks = async (_req, res) => {
  const result = await mockService.clearMocks()
  res.status(HTTP_STATUS.OK).json(result)
}
