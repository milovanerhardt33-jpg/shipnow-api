import mongoose from 'mongoose'
import { ORDER_PRIORITY, ORDER_STATUS } from '../constants/index.js'

// El modelo solo define el esquema: sin lógica de negocio ni de HTTP.
const addressSchema = new mongoose.Schema(
  {
    street: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true }
  },
  { _id: false }
)

const orderSchema = new mongoose.Schema(
  {
    // Cliente que hizo el pedido
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    origin: { type: addressSchema, required: true },
    destination: { type: addressSchema, required: true },
    packageWeightKg: { type: Number, required: true, min: 0 },
    price: { type: Number, required: true, min: 0 },
    status: { type: String, enum: Object.values(ORDER_STATUS), default: ORDER_STATUS.PENDING },
    priority: { type: String, enum: Object.values(ORDER_PRIORITY), default: ORDER_PRIORITY.MEDIUM },
    isMock: { type: Boolean, default: false }
  },
  { timestamps: true }
)

export const OrderModel = mongoose.model('Order', orderSchema)
