import bcrypt from 'bcryptjs'
import { config } from '../config/env.config.js'
import {
  MOCK_LIMITS,
  MOCK_USER_PASSWORD,
  ORDER_STATUS,
  USER_ROLES
} from '../constants/index.js'
import { deliveryRepository } from '../repositories/delivery.repository.js'
import { orderRepository } from '../repositories/order.repository.js'
import { userRepository } from '../repositories/user.repository.js'
import { BadRequestError, ForbiddenError } from '../utils/errors.js'
import { buildDelivery, buildOrder, buildUser, pick } from '../utils/mock.factories.js'

// Lógica del módulo de mocking: valida cantidades, arma datos relacionados y,
// solo en la carga de prueba, los guarda a través de los Repositories.

const SALT_ROUNDS = 10

// ---------- validaciones ----------

const parseQty = (value, label, { min = 1, fallback = MOCK_LIMITS.DEFAULT_QTY } = {}) => {
  if (value === undefined || value === '') return fallback
  const qty = Number(value)
  if (!/^\d+$/.test(String(value)) || qty < min || qty > MOCK_LIMITS.MAX_QTY) {
    throw new BadRequestError(`${label} debe ser un entero entre ${min} y ${MOCK_LIMITS.MAX_QTY}`)
  }
  return qty
}

const parseRole = (role) => {
  if (role === undefined || role === '') return undefined
  if (!Object.values(USER_ROLES).includes(role)) {
    throw new BadRequestError(`role inválido. Valores permitidos: ${Object.values(USER_ROLES).join(', ')}`)
  }
  return role
}

// La carga de datos modifica la base: se bloquea en producción.
const assertSeedAllowed = () => {
  if (config.isProduction) {
    throw new ForbiddenError('La carga de datos de prueba está deshabilitada en producción')
  }
}

// ---------- generación (sin tocar la base) ----------

const times = (qty, factory) => Array.from({ length: qty }, factory)

// Mezcla razonable de clientes y repartidores para los listados de usuarios.
const randomUserRole = () => (Math.random() < 0.7 ? USER_ROLES.USER : USER_ROLES.COURIER)

// Dataset completo y coherente:
// - cada pedido pertenece a un cliente (rol USER)
// - cada entrega pertenece a un pedido y, si ya fue asignada, a un repartidor (rol COURIER)
// - los pedidos cancelados no tienen entrega
// - sin repartidores, ningún pedido puede pasar de PENDING/CANCELLED
const buildDataset = ({ clients, couriers, orders, allowCancelled = true }) => {
  const clientList = times(clients, () => buildUser({ role: USER_ROLES.USER }))
  const courierList = times(couriers, () => buildUser({ role: USER_ROLES.COURIER }))

  let statuses = Object.values(ORDER_STATUS)
  if (courierList.length === 0) {
    statuses = statuses.filter((s) => s === ORDER_STATUS.PENDING || s === ORDER_STATUS.CANCELLED)
  }
  if (!allowCancelled) statuses = statuses.filter((s) => s !== ORDER_STATUS.CANCELLED)

  const orderList = times(orders, () => buildOrder({ user: pick(clientList), status: pick(statuses) }))
  const deliveryList = orderList
    .map((order) => buildDelivery({ order, courier: courierList.length ? pick(courierList) : null }))
    .filter(Boolean)

  return { users: clientList, couriers: courierList, orders: orderList, deliveries: deliveryList }
}

// Cuántos clientes y repartidores hacen falta para generar `qty` pedidos.
const sizeFor = (qty) => ({
  clients: Math.max(1, Math.ceil(qty / 3)),
  couriers: Math.max(1, Math.ceil(qty / 5))
})

class MockService {
  generateUsers({ qty, role } = {}) {
    const amount = parseQty(qty, 'qty')
    const forcedRole = parseRole(role)
    return times(amount, () => buildUser({ role: forcedRole ?? randomUserRole() }))
  }

  generateCouriers({ qty } = {}) {
    const amount = parseQty(qty, 'qty')
    return times(amount, () => buildUser({ role: USER_ROLES.COURIER }))
  }

  generateOrders({ qty } = {}) {
    const amount = parseQty(qty, 'qty')
    return buildDataset({ ...sizeFor(amount), orders: amount }).orders
  }

  generateDeliveries({ qty } = {}) {
    const amount = parseQty(qty, 'qty')
    // Sin pedidos cancelados, cada pedido genera exactamente una entrega.
    return buildDataset({ ...sizeFor(amount), orders: amount, allowCancelled: false }).deliveries
  }

  generateDataset(params = {}) {
    return buildDataset(this.#datasetSizes(params))
  }

  // ---------- carga de datos de prueba (guarda en MongoDB) ----------

  // Inserta `qty` usuarios (clientes y repartidores mezclados). Devuelve { insertados, coleccion }.
  async seedUsers({ qty } = {}) {
    assertSeedAllowed()
    const amount = parseQty(qty, 'qty')
    const users = times(amount, () => buildUser({ role: randomUserRole() }))
    const insertados = await userRepository.insertMany(await this.#withPassword(users))
    return { insertados, coleccion: userRepository.collectionName }
  }

  // Inserta un dataset relacionado: usuarios + repartidores → pedidos → entregas.
  async seedDataset(params = {}) {
    assertSeedAllowed()
    const dataset = buildDataset(this.#datasetSizes(params))

    const users = await userRepository.insertMany(
      await this.#withPassword([...dataset.users, ...dataset.couriers])
    )
    const orders = dataset.orders.length ? await orderRepository.insertMany(dataset.orders) : 0
    const deliveries = dataset.deliveries.length
      ? await deliveryRepository.insertMany(dataset.deliveries)
      : 0

    return {
      insertados: users + orders + deliveries,
      colecciones: {
        [userRepository.collectionName]: users,
        [orderRepository.collectionName]: orders,
        [deliveryRepository.collectionName]: deliveries
      }
    }
  }

  // Borra SOLO lo creado por el mocking (isMock = true). Los datos reales no se tocan.
  async clearMocks() {
    assertSeedAllowed()
    const deliveries = await deliveryRepository.deleteMocks()
    const orders = await orderRepository.deleteMocks()
    const users = await userRepository.deleteMocks()

    return {
      eliminados: deliveries + orders + users,
      colecciones: {
        [userRepository.collectionName]: users,
        [orderRepository.collectionName]: orders,
        [deliveryRepository.collectionName]: deliveries
      }
    }
  }

  // ---------- helpers privados ----------

  #datasetSizes({ users, couriers, orders } = {}) {
    const clients = parseQty(users, 'users', { min: 0, fallback: 5 })
    const courierCount = parseQty(couriers, 'couriers', { min: 0, fallback: 2 })
    const orderCount = parseQty(orders, 'orders', { min: 0, fallback: 10 })

    if (orderCount > 0 && clients === 0) {
      throw new BadRequestError('Para generar pedidos hace falta al menos 1 usuario (users >= 1)')
    }
    return { clients, couriers: courierCount, orders: orderCount }
  }

  // Todos los usuarios de prueba comparten la misma contraseña, hasheada UNA sola vez.
  #passwordHash = null
  async #withPassword(users) {
    this.#passwordHash ??= await bcrypt.hash(MOCK_USER_PASSWORD, SALT_ROUNDS)
    return users.map((user) => ({ ...user, password: this.#passwordHash }))
  }
}

export const mockService = new MockService()
