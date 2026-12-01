import { HTTP_STATUS } from '../constants/index.js'
import { AppError, NotFoundError } from '../utils/errors.js'

export const notFoundHandler = (req, _res, next) => {
  next(new NotFoundError(`Ruta no encontrada: ${req.method} ${req.originalUrl}`))
}

// Middleware central de errores: formato único { status: 'error', message }.
// eslint-disable-next-line no-unused-vars
export const errorHandler = (error, _req, res, _next) => {
  // JSON mal formado en el body
  if (error.type === 'entity.parse.failed') {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({ status: 'error', message: 'El body no es un JSON válido' })
  }

  if (error instanceof AppError) {
    return res.status(error.statusCode).json({ status: 'error', message: error.message })
  }

  // Error inesperado: se registra en el servidor y no se expone el detalle al cliente.
  console.error('Error inesperado:', error)
  res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ status: 'error', message: 'Error interno del servidor' })
}
