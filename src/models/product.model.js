import mongoose from 'mongoose'
import { PRODUCT_STATUS } from '../constants/index.js'

// El modelo solo define el esquema: sin lógica de negocio ni de HTTP.
const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    price: { type: Number, required: true, min: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    status: {
      type: String,
      enum: Object.values(PRODUCT_STATUS),
      default: PRODUCT_STATUS.AVAILABLE
    }
  },
  { timestamps: true }
)

export const ProductModel = mongoose.model('Product', productSchema)
