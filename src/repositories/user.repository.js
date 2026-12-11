import mongoose from 'mongoose'
import { UserModel } from '../models/user.model.js'
import { ConflictError } from '../utils/errors.js'

// Encapsula el acceso a datos de usuarios.
// Por defecto NUNCA devuelve el hash de la contraseña: solo se pide explícitamente.

const PUBLIC_PROJECTION = { password: 0, __v: 0 }
const DEFAULT_SORT = { createdAt: -1 }

class UserRepository {
  get collectionName() {
    return UserModel.collection.collectionName
  }

  async getAll() {
    return UserModel.find({}, PUBLIC_PROJECTION).sort(DEFAULT_SORT).lean()
  }

  async getById(id) {
    if (!mongoose.isValidObjectId(id)) return null
    return UserModel.findById(id, PUBLIC_PROJECTION).lean()
  }

  async getByEmail(email) {
    return UserModel.findOne({ email: String(email).toLowerCase().trim() }, PUBLIC_PROJECTION).lean()
  }

  async create(data) {
    try {
      const user = await UserModel.create(data)
      return user.toObject({
        versionKey: false,
        transform: (_doc, ret) => {
          delete ret.password
          return ret
        }
      })
    } catch (error) {
      // Índice único de email violado (dos altas simultáneas): se traduce acá
      // para que el Service no dependa de códigos de MongoDB.
      if (error.code === 11000) throw new ConflictError('Ya existe un usuario con ese email')
      throw error
    }
  }

  // Inserta varios usuarios de una vez (carga de datos de prueba). Devuelve la cantidad insertada.
  async insertMany(docs) {
    try {
      const inserted = await UserModel.insertMany(docs)
      return inserted.length
    } catch (error) {
      if (error.code === 11000) throw new ConflictError('Algún email de prueba ya existe en la base')
      throw error
    }
  }

  async deleteMocks() {
    const { deletedCount } = await UserModel.deleteMany({ isMock: true })
    return deletedCount
  }
}

export const userRepository = new UserRepository()
