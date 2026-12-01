import mongoose from 'mongoose'
import { ProductModel } from '../models/product.model.js'

// ÚNICO lugar (junto con UserRepository) que conoce Mongoose/MongoDB.
// Encapsula el acceso a datos: proyecciones, orden por defecto, ids inválidos.
// No tiene lógica de negocio: solo busca y guarda.

const PROJECTION = { __v: 0 }
const DEFAULT_SORT = { createdAt: -1 }

class ProductRepository {
  async getAll(filter = {}) {
    return ProductModel.find(filter, PROJECTION).sort(DEFAULT_SORT).lean()
  }

  async getById(id) {
    if (!mongoose.isValidObjectId(id)) return null
    return ProductModel.findById(id, PROJECTION).lean()
  }

  async create(data) {
    const product = await ProductModel.create(data)
    return product.toObject({ versionKey: false })
  }

  async update(id, changes) {
    if (!mongoose.isValidObjectId(id)) return null
    return ProductModel.findByIdAndUpdate(id, changes, {
      returnDocument: 'after',
      runValidators: true,
      projection: PROJECTION
    }).lean()
  }

  async delete(id) {
    if (!mongoose.isValidObjectId(id)) return null
    return ProductModel.findByIdAndDelete(id, { projection: PROJECTION }).lean()
  }
}

export const productRepository = new ProductRepository()
