// Valores inmutables del dominio. Se usan en toda la app en lugar de strings sueltos.

export const USER_ROLES = Object.freeze({
  ADMIN: 'admin',
  USER: 'user', // cliente: el que hace pedidos
  COURIER: 'courier' // repartidor: el que los entrega
})

export const PRODUCT_STATUS = Object.freeze({
  AVAILABLE: 'available',
  OUT_OF_STOCK: 'out_of_stock'
})

export const ORDER_STATUS = Object.freeze({
  PENDING: 'pending',
  ASSIGNED: 'assigned',
  IN_TRANSIT: 'in_transit',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled'
})

export const ORDER_PRIORITY = Object.freeze({
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  URGENT: 'urgent'
})

export const DELIVERY_STATUS = Object.freeze({
  UNASSIGNED: 'unassigned', // todavía sin repartidor
  ASSIGNED: 'assigned',
  IN_TRANSIT: 'in_transit',
  DELIVERED: 'delivered'
})

// Límites del módulo de mocking (cantidades por request).
export const MOCK_LIMITS = Object.freeze({
  DEFAULT_QTY: 10,
  MAX_QTY: 100
})

// Contraseña con la que se crean TODOS los usuarios de prueba (se guarda hasheada).
export const MOCK_USER_PASSWORD = 'Test1234'

export const HTTP_STATUS = Object.freeze({
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL_SERVER_ERROR: 500
})
