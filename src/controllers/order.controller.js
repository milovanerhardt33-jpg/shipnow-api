import { HTTP_STATUS } from '../constants/index.js'
import { orderService } from '../services/order.service.js'

export const getOrders = async (_req, res) => {
  const orders = await orderService.getAll()
  res.status(HTTP_STATUS.OK).json({ status: 'success', payload: orders })
}
