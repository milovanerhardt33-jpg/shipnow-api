import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import bcrypt from 'bcryptjs'

process.env.PORT = '3000'
process.env.MONGODB_URI = 'mongodb://no-se-usa'
process.env.NODE_ENV = 'test'

const { default: app } = await import('../src/app.js')
const { userRepository } = await import('../src/repositories/user.repository.js')
const { orderRepository } = await import('../src/repositories/order.repository.js')
const { deliveryRepository } = await import('../src/repositories/delivery.repository.js')
const C = await import('../src/constants/index.js')

const ROLES = Object.values(C.USER_ROLES)
const ORDER_STATUSES = Object.values(C.ORDER_STATUS)
const PRIORITIES = Object.values(C.ORDER_PRIORITY)
const DELIVERY_STATUSES = Object.values(C.DELIVERY_STATUS)
const EMAIL_REGEX = /^[a-z]+\.[a-z]+\.[a-z0-9]{5}@test\.com$/

// --- Los Repositories se reemplazan: los GET NO deben tocarlos; los POST/DELETE se registran ---
const calls = []
const forbid = (name) => async () => { throw new Error(`GET /mocks no debe llamar a ${name}`) }
const stub = (repo, label, impl) => {
  repo.insertMany = async (docs) => { calls.push({ label, op: 'insertMany', docs }); return impl ? impl(docs) : docs.length }
  repo.deleteMocks = async () => { calls.push({ label, op: 'deleteMocks' }); return 3 }
  repo.getAll = forbid(`${label}.getAll`)
}
stub(userRepository, 'users')
stub(orderRepository, 'orders')
stub(deliveryRepository, 'deliveries')

let server
let base
before(async () => {
  server = app.listen(0)
  await new Promise((r) => server.once('listening', r))
  base = `http://127.0.0.1:${server.address().port}`
})
after(() => server.close())

const call = async (method, path) => {
  const res = await fetch(base + path, { method })
  return { status: res.status, body: await res.json() }
}

// ---------- invariantes de coherencia ----------
const assertDatasetIsCoherent = ({ users, couriers, orders, deliveries }) => {
  const ids = [...users, ...couriers, ...orders, ...deliveries].map((x) => x._id)
  assert.equal(new Set(ids).size, ids.length, 'ids únicos')

  const emails = [...users, ...couriers].map((u) => u.email)
  assert.equal(new Set(emails).size, emails.length, 'emails únicos')

  const clientIds = new Set(users.map((u) => u._id))
  const courierIds = new Set(couriers.map((u) => u._id))
  const ordersById = new Map(orders.map((o) => [o._id, o]))

  users.forEach((u) => assert.equal(u.role, C.USER_ROLES.USER))
  couriers.forEach((u) => assert.equal(u.role, C.USER_ROLES.COURIER))

  for (const o of orders) {
    assert.ok(clientIds.has(o.user), 'pedido ↔ usuario (cliente)')
    assert.ok(ORDER_STATUSES.includes(o.status))
    assert.ok(PRIORITIES.includes(o.priority))
    assert.ok(o.origin.street && o.origin.city && o.destination.street && o.destination.city)
    assert.ok(o.packageWeightKg > 0 && o.price > 0)
  }

  const deliveredOrderIds = new Set()
  for (const d of deliveries) {
    const order = ordersById.get(d.order)
    assert.ok(order, 'entrega ↔ pedido existente')
    assert.ok(!deliveredOrderIds.has(d.order), 'una sola entrega por pedido')
    deliveredOrderIds.add(d.order)
    assert.notEqual(order.status, C.ORDER_STATUS.CANCELLED, 'pedido cancelado sin entrega')
    assert.ok(DELIVERY_STATUSES.includes(d.status))

    if (d.status === C.DELIVERY_STATUS.UNASSIGNED) {
      assert.equal(d.courier, null)
      assert.equal(order.status, C.ORDER_STATUS.PENDING)
      assert.equal(d.assignedAt, null)
    } else {
      assert.ok(courierIds.has(d.courier), 'entrega ↔ repartidor con rol courier')
      assert.ok(d.assignedAt)
    }
    if (d.status === C.DELIVERY_STATUS.DELIVERED) {
      assert.equal(order.status, C.ORDER_STATUS.DELIVERED)
      assert.ok(new Date(d.deliveredAt) >= new Date(d.assignedAt))
    } else {
      assert.equal(d.deliveredAt, null)
    }
    if (d.status === C.DELIVERY_STATUS.IN_TRANSIT) assert.equal(order.status, C.ORDER_STATUS.IN_TRANSIT)
    if (d.status === C.DELIVERY_STATUS.ASSIGNED) assert.equal(order.status, C.ORDER_STATUS.ASSIGNED)
  }
  // Todo pedido no cancelado tiene su entrega
  for (const o of orders) {
    if (o.status !== C.ORDER_STATUS.CANCELLED) assert.ok(deliveredOrderIds.has(o._id), 'pedido activo con entrega')
  }
}

// ---------- GET: datos simulados sin guardar ----------

test('GET /users?qty=2: 2 usuarios con roles válidos, sin password y sin tocar la base', async () => {
  const r = await call('GET', '/api/mocks/users?qty=2')
  assert.equal(r.status, 200)
  assert.equal(r.body.length, 2)
  for (const u of r.body) {
    assert.ok(ROLES.includes(u.role))
    assert.match(u.email, EMAIL_REGEX)
    assert.ok(u.firstName && u.lastName)
    assert.equal('password' in u, false)
  }
  assert.equal(calls.length, 0)
})

test('GET /users sin qty usa el valor por defecto', async () => {
  const r = await call('GET', '/api/mocks/users')
  assert.equal(r.body.length, C.MOCK_LIMITS.DEFAULT_QTY)
})

test('GET /users: la mezcla incluye clientes y repartidores (qty máx)', async () => {
  const r = await call('GET', `/api/mocks/users?qty=${C.MOCK_LIMITS.MAX_QTY}`)
  const roles = new Set(r.body.map((u) => u.role))
  assert.ok(roles.has(C.USER_ROLES.USER) && roles.has(C.USER_ROLES.COURIER))
  assert.ok(!roles.has(C.USER_ROLES.ADMIN))
})

test('GET /users?role=...: filtra por rol y rechaza roles inválidos', async () => {
  const admins = await call('GET', `/api/mocks/users?qty=5&role=${C.USER_ROLES.ADMIN}`)
  assert.ok(admins.body.every((u) => u.role === C.USER_ROLES.ADMIN))
  assert.equal((await call('GET', '/api/mocks/users?role=superadmin')).status, 400)
})

test('qty inválido → 400 en todos los GET y en el seed', async () => {
  for (const qty of ['0', '-1', '101', 'abc', '1.5', '1e2']) {
    for (const path of ['users', 'couriers', 'orders', 'deliveries']) {
      const r = await call('GET', `/api/mocks/${path}?qty=${qty}`)
      assert.equal(r.status, 400, `${path} qty=${qty}`)
      assert.equal(r.body.status, 'error')
    }
    assert.equal((await call('POST', `/api/mocks/seed?qty=${qty}`)).status, 400)
  }
  assert.equal(calls.length, 0)
})

test('GET /couriers: todos con rol courier', async () => {
  const r = await call('GET', '/api/mocks/couriers?qty=8')
  assert.equal(r.body.length, 8)
  assert.ok(r.body.every((u) => u.role === C.USER_ROLES.COURIER))
})

test('GET /orders y /deliveries: cantidad pedida y valores de las constantes', async () => {
  const orders = await call('GET', '/api/mocks/orders?qty=25')
  assert.equal(orders.body.length, 25)
  assert.ok(orders.body.every((o) => ORDER_STATUSES.includes(o.status) && PRIORITIES.includes(o.priority)))

  const deliveries = await call('GET', '/api/mocks/deliveries?qty=25')
  assert.equal(deliveries.body.length, 25)
  assert.ok(deliveries.body.every((d) => DELIVERY_STATUSES.includes(d.status)))
  assert.equal(calls.length, 0)
})

test('GET /dataset: relaciones coherentes en muchas corridas con tamaños variados', async () => {
  for (let i = 0; i < 40; i++) {
    const users = 1 + (i % 7)
    const couriers = i % 4
    const orders = (i * 3) % 30
    const r = await call('GET', `/api/mocks/dataset?users=${users}&couriers=${couriers}&orders=${orders}`)
    assert.equal(r.status, 200)
    assert.equal(r.body.users.length, users)
    assert.equal(r.body.couriers.length, couriers)
    assert.equal(r.body.orders.length, orders)
    assertDatasetIsCoherent(r.body)
  }
})

test('GET /dataset sin repartidores: no hay entregas asignadas ni en tránsito', async () => {
  const r = await call('GET', '/api/mocks/dataset?users=3&couriers=0&orders=40')
  assertDatasetIsCoherent(r.body)
  assert.ok(r.body.deliveries.every((d) => d.status === C.DELIVERY_STATUS.UNASSIGNED))
  assert.ok(r.body.orders.every((o) => [C.ORDER_STATUS.PENDING, C.ORDER_STATUS.CANCELLED].includes(o.status)))
})

test('GET /dataset: pedidos sin usuarios → 400; defaults razonables', async () => {
  assert.equal((await call('GET', '/api/mocks/dataset?users=0&orders=5')).status, 400)
  const r = await call('GET', '/api/mocks/dataset')
  assert.equal(r.body.users.length, 5)
  assert.equal(r.body.couriers.length, 2)
  assert.equal(r.body.orders.length, 10)
})

// ---------- POST: carga controlada ----------

test('POST /seed?qty=10: inserta 10 usuarios y responde { insertados, coleccion }', async () => {
  calls.length = 0
  const r = await call('POST', '/api/mocks/seed?qty=10')
  assert.equal(r.status, 201)
  assert.deepEqual(r.body, { insertados: 10, coleccion: 'users' })

  assert.equal(calls.length, 1)
  const { docs } = calls[0]
  assert.equal(docs.length, 10)
  for (const u of docs) {
    assert.ok(ROLES.includes(u.role))
    assert.equal(u.isMock, true)
    assert.notEqual(u.password, C.MOCK_USER_PASSWORD, 'no se guarda en texto plano')
    assert.ok(await bcrypt.compare(C.MOCK_USER_PASSWORD, u.password), 'hash de la contraseña de prueba')
  }
})

test('POST /seed/dataset: inserta usuarios → pedidos → entregas con relaciones íntegras', async () => {
  calls.length = 0
  const r = await call('POST', '/api/mocks/seed/dataset?users=4&couriers=2&orders=15')
  assert.equal(r.status, 201)
  assert.deepEqual(calls.map((c) => c.label), ['users', 'orders', 'deliveries'], 'orden de inserción')

  const [u, o, d] = calls.map((c) => c.docs)
  assert.equal(u.length, 6)
  assert.equal(o.length, 15)
  assert.equal(r.body.insertados, u.length + o.length + d.length)
  assert.deepEqual(r.body.colecciones, { users: 6, orders: 15, deliveries: d.length })

  assertDatasetIsCoherent({
    users: u.filter((x) => x.role === C.USER_ROLES.USER),
    couriers: u.filter((x) => x.role === C.USER_ROLES.COURIER),
    orders: o,
    deliveries: d
  })
})

test('POST /seed/dataset: validaciones', async () => {
  calls.length = 0
  assert.equal((await call('POST', '/api/mocks/seed/dataset?users=0&orders=3')).status, 400)
  assert.equal((await call('POST', '/api/mocks/seed/dataset?orders=500')).status, 400)
  assert.equal(calls.length, 0)
})

test('DELETE /seed: borra solo lo mock, en orden entregas → pedidos → usuarios', async () => {
  calls.length = 0
  const r = await call('DELETE', '/api/mocks/seed')
  assert.equal(r.status, 200)
  assert.deepEqual(calls.map((c) => c.label), ['deliveries', 'orders', 'users'])
  assert.equal(r.body.eliminados, 9)
})

test('un fallo de la base en el seed → 500 genérico', async () => {
  const original = userRepository.insertMany
  const originalError = console.error
  console.error = () => {}
  userRepository.insertMany = async () => { throw new Error('mongo caído') }
  const r = await call('POST', '/api/mocks/seed?qty=3')
  userRepository.insertMany = original
  console.error = originalError
  assert.equal(r.status, 500)
  assert.ok(!JSON.stringify(r.body).includes('mongo'))
})

// ---------- producción ----------

test('en producción la carga y el borrado devuelven 403 y los GET siguen funcionando', () => {
  const appUrl = pathToFileURL(resolve('src/app.js')).href
  const script = `
    const { default: app } = await import('${appUrl}')
    const server = app.listen(0)
    await new Promise((r) => server.once('listening', r))
    const base = 'http://127.0.0.1:' + server.address().port
    const out = {}
    for (const [k, method, path] of [
      ['seed', 'POST', '/api/mocks/seed?qty=2'],
      ['dataset', 'POST', '/api/mocks/seed/dataset'],
      ['clear', 'DELETE', '/api/mocks/seed'],
      ['get', 'GET', '/api/mocks/users?qty=2']
    ]) out[k] = (await fetch(base + path, { method })).status
    console.log(JSON.stringify(out))
    server.close()
  `
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: mkdtempSync(join(tmpdir(), 'shipnow-prod-')),
    env: { PATH: process.env.PATH, PORT: '3000', MONGODB_URI: 'mongodb://x', NODE_ENV: 'production' },
    encoding: 'utf8'
  })
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(JSON.parse(result.stdout), { seed: 403, dataset: 403, clear: 403, get: 200 })
})

// ---------- compatibilidad con los esquemas reales de Mongoose ----------

test('los documentos simulados pasan la validación de los modelos reales (lo que aplica insertMany)', async () => {
  const { UserModel } = await import('../src/models/user.model.js')
  const { OrderModel } = await import('../src/models/order.model.js')
  const { DeliveryModel } = await import('../src/models/delivery.model.js')

  for (let i = 0; i < 20; i++) {
    const r = await call('GET', '/api/mocks/dataset?users=4&couriers=3&orders=30')
    const withPassword = (u) => ({ ...u, password: 'hash' })

    for (const u of [...r.body.users, ...r.body.couriers]) {
      assert.equal(new UserModel(withPassword(u)).validateSync(), undefined, JSON.stringify(u))
    }
    for (const o of r.body.orders) assert.equal(new OrderModel(o).validateSync(), undefined, JSON.stringify(o))
    for (const d of r.body.deliveries) assert.equal(new DeliveryModel(d).validateSync(), undefined, JSON.stringify(d))
  }
})
