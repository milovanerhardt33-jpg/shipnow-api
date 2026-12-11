import { HTTP_STATUS } from '../constants/index.js'
import { deliveryService } from '../services/delivery.service.js'

export const getDeliveries = async (_req, res) => {
  const deliveries = await deliveryService.getAll()
  res.status(HTTP_STATUS.OK).json({ status: 'success', payload: deliveries })
}
