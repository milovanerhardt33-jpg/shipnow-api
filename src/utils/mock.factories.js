import { fakerES } from '@faker-js/faker'
import { DELIVERY_STATUS, ORDER_PRIORITY, ORDER_STATUS } from '../constants/index.js'

// Factories: cada una genera UNA entidad simulada con la forma de su modelo real.
// Funciones puras (sin base de datos, sin HTTP). Los ids se generan acá para poder
// relacionar las entidades entre sí antes de guardarlas.

const faker = fakerES

const slug = (text) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '')

export const pick = (list) => faker.helpers.arrayElement(list)

export const buildUser = ({ role }) => {
  const firstName = faker.person.firstName()
  const lastName = faker.person.lastName()
  // El sufijo aleatorio evita emails repetidos entre cargas sucesivas.
  const token = faker.string.alphanumeric({ length: 5, casing: 'lower' })

  return {
    _id: faker.database.mongodbObjectId(),
    firstName,
    lastName,
    email: `${slug(firstName)}.${slug(lastName)}.${token}@test.com`,
    role,
    isMock: true
  }
}

const buildAddress = () => ({
  street: faker.location.streetAddress(),
  city: faker.location.city()
})

export const buildOrder = ({ user, status }) => ({
  _id: faker.database.mongodbObjectId(),
  user: user._id,
  origin: buildAddress(),
  destination: buildAddress(),
  packageWeightKg: faker.number.float({ min: 0.1, max: 30, fractionDigits: 1 }),
  price: faker.number.int({ min: 1500, max: 25000 }),
  status,
  priority: pick(Object.values(ORDER_PRIORITY)),
  isMock: true
})

// Estado de la entrega que corresponde a cada estado de pedido.
// Un pedido CANCELLED no tiene entrega.
const DELIVERY_STATUS_BY_ORDER_STATUS = Object.freeze({
  [ORDER_STATUS.PENDING]: DELIVERY_STATUS.UNASSIGNED,
  [ORDER_STATUS.ASSIGNED]: DELIVERY_STATUS.ASSIGNED,
  [ORDER_STATUS.IN_TRANSIT]: DELIVERY_STATUS.IN_TRANSIT,
  [ORDER_STATUS.DELIVERED]: DELIVERY_STATUS.DELIVERED
})

export const deliveryStatusFor = (orderStatus) => DELIVERY_STATUS_BY_ORDER_STATUS[orderStatus] ?? null

// Devuelve null si el pedido no admite entrega (cancelado).
export const buildDelivery = ({ order, courier }) => {
  const status = deliveryStatusFor(order.status)
  if (!status) return null

  const hasCourier = status !== DELIVERY_STATUS.UNASSIGNED
  const assignedAt = hasCourier ? faker.date.recent({ days: 10 }) : null
  const deliveredAt =
    status === DELIVERY_STATUS.DELIVERED
      ? faker.date.soon({ days: 3, refDate: assignedAt })
      : null

  return {
    _id: faker.database.mongodbObjectId(),
    order: order._id,
    courier: hasCourier ? courier._id : null,
    status,
    assignedAt,
    deliveredAt,
    isMock: true
  }
}
