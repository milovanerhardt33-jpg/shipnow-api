import { orderRepository } from '../repositories/order.repository.js'

class OrderService {
  async getAll() {
    return orderRepository.getAll()
  }
}

export const orderService = new OrderService()
