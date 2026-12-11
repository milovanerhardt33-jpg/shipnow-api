import { DeliveryModel } from '../models/delivery.model.js'

const PROJECTION = { __v: 0 }

class DeliveryRepository {
  get collectionName() {
    return DeliveryModel.collection.collectionName
  }

  async getAll(filter = {}) {
    return DeliveryModel.find(filter, PROJECTION)
      .populate('order', 'status priority destination')
      .populate('courier', 'firstName lastName email role')
      .sort({ createdAt: -1 })
      .lean()
  }

  async insertMany(docs) {
    const inserted = await DeliveryModel.insertMany(docs)
    return inserted.length
  }

  async deleteMocks() {
    const { deletedCount } = await DeliveryModel.deleteMany({ isMock: true })
    return deletedCount
  }
}

export const deliveryRepository = new DeliveryRepository()
