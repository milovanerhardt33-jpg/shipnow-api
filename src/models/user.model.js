import mongoose from 'mongoose'
import { USER_ROLES } from '../constants/index.js'

// El modelo solo define el esquema: sin lógica de negocio ni de HTTP.
const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: Object.values(USER_ROLES),
      default: USER_ROLES.USER
    },
    // true = creado por el módulo de mocking (permite borrarlo sin tocar datos reales)
    isMock: { type: Boolean, default: false }
  },
  { timestamps: true }
)

export const UserModel = mongoose.model('User', userSchema)
