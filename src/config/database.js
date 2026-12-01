import mongoose from 'mongoose'
import { config } from './env.config.js'

export const connectDB = async () => {
  try {
    await mongoose.connect(config.mongodbUri, { serverSelectionTimeoutMS: 5000 })
    console.log('Base de datos conectada')
  } catch (error) {
    throw new Error(`No se pudo conectar a MongoDB. Revisá MONGODB_URI en tu .env. Detalle: ${error.message}`)
  }
}
