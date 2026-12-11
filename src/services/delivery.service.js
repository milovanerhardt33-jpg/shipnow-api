import { deliveryRepository } from '../repositories/delivery.repository.js'

class DeliveryService {
  async getAll() {
    return deliveryRepository.getAll()
  }
}

export const deliveryService = new DeliveryService()
