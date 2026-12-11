import mongoose from 'mongoose'
import { DELIVERY_STATUS } from '../constants/index.js'

// El modelo solo define el esquema: sin lógica de negocio ni de HTTP.
const deliverySchema = new mongoose.Schema(
  {
    // Pedido que se entrega
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    // Repartidor (usuario con rol courier). Es null mientras la entrega no tiene repartidor.
    courier: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    status: { type: String, enum: Object.values(DELIVERY_STATUS), default: DELIVERY_STATUS.UNASSIGNED },
    assignedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    isMock: { type: Boolean, default: false }
  },
  { timestamps: true }
)

export const DeliveryModel = mongoose.model('Delivery', deliverySchema)
