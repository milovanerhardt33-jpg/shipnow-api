import { HTTP_STATUS } from '../constants/index.js'

// Error con código HTTP: los Services lo lanzan, el middleware de errores lo traduce a respuesta.
export class AppError extends Error {
  constructor(message, statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR) {
    super(message)
    this.name = this.constructor.name
    this.statusCode = statusCode
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Solicitud inválida') {
    super(message, HTTP_STATUS.BAD_REQUEST)
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Operación no permitida') {
    super(message, HTTP_STATUS.FORBIDDEN)
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Recurso no encontrado') {
    super(message, HTTP_STATUS.NOT_FOUND)
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Conflicto con el estado actual del recurso') {
    super(message, HTTP_STATUS.CONFLICT)
  }
}
