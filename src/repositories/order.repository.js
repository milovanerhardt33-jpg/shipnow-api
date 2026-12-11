import { OrderModel } from '../models/order.model.js'

const PROJECTION = { __v: 0 }

class OrderRepository {
  get collectionName() {
    return OrderModel.collection.collectionName
  }

  async getAll(filter = {}) {
    return OrderModel.find(filter, PROJECTION)
      .populate('user', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean()
  }

  async insertMany(docs) {
    const inserted = await OrderModel.insertMany(docs)
    return inserted.length
  }

  async deleteMocks() {
    const { deletedCount } = await OrderModel.deleteMany({ isMock: true })
    return deletedCount
  }
}

export const orderRepository = new OrderRepository()
