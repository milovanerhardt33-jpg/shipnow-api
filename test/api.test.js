import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'

process.env.PORT = '3000'
process.env.MONGODB_URI = 'mongodb://no-se-usa'
process.env.NODE_ENV = 'test'

const { default: app } = await import('../src/app.js')
const { productRepository } = await import('../src/repositories/product.repository.js')
const { userRepository } = await import('../src/repositories/user.repository.js')
const { PRODUCT_STATUS, USER_ROLES } = await import('../src/constants/index.js')

// --- Almacén en memoria que reemplaza SOLO el acceso a datos (los Repositories) ---
let products = []
let users = []
let seq = 0
const newId = () => String(++seq).padStart(24, '0')
const isId = (id) => /^\d{24}$/.test(id)

productRepository.getAll = async (filter = {}) => products.filter((p) => !filter.status || p.status === filter.status)
productRepository.getById = async (id) => (isId(id) ? products.find((p) => p._id === id) ?? null : null)
productRepository.create = async (data) => {
  const doc = { _id: newId(), ...data }
  products.push(doc)
  return doc
}
productRepository.update = async (id, changes) => {
  const doc = products.find((p) => p._id === id)
  if (!doc) return null
  Object.assign(doc, changes)
  return doc
}
productRepository.delete = async (id) => {
  const doc = products.find((p) => p._id === id)
  if (!doc) return null
  products = products.filter((p) => p._id !== id)
  return doc
}
userRepository.getAll = async () => users.map(({ password, ...rest }) => rest)
userRepository.getById = async (id) => {
  const u = users.find((x) => x._id === id)
  if (!u) return null
  const { password, ...rest } = u
  return rest
}
userRepository.getByEmail = async (email) => users.find((u) => u.email === email.toLowerCase().trim()) ?? null
userRepository.create = async (data) => {
  const doc = { _id: newId(), ...data, email: data.email.toLowerCase().trim() }
  users.push(doc)
  const { password, ...rest } = doc
  return rest
}

let server
let base
before(async () => {
  server = app.listen(0)
  await new Promise((r) => server.once('listening', r))
  base = `http://127.0.0.1:${server.address().port}`
})
after(() => server.close())

const call = async (method, path, body) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body)
  })
  return { status: res.status, body: await res.json() }
}

test('health', async () => {
  const r = await call('GET', '/health')
  assert.equal(r.status, 200)
})

test('productos: crear con stock > 0 queda AVAILABLE (201)', async () => {
  const r = await call('POST', '/api/products', { name: 'Caja chica', price: 1500, stock: 5 })
  assert.equal(r.status, 201)
  assert.equal(r.body.payload.status, PRODUCT_STATUS.AVAILABLE)
})

test('productos: el cliente no puede forzar el status', async () => {
  const r = await call('POST', '/api/products', { name: 'Sin stock', price: 10, stock: 0, status: PRODUCT_STATUS.AVAILABLE })
  assert.equal(r.status, 201)
  assert.equal(r.body.payload.status, PRODUCT_STATUS.OUT_OF_STOCK)
})

test('productos: el listado oculta los sin stock, salvo includeOutOfStock=true', async () => {
  const onlyAvailable = await call('GET', '/api/products')
  assert.equal(onlyAvailable.status, 200)
  assert.ok(onlyAvailable.body.payload.every((p) => p.status === PRODUCT_STATUS.AVAILABLE))
  assert.equal(onlyAvailable.body.payload.length, 1)

  const all = await call('GET', '/api/products?includeOutOfStock=true')
  assert.equal(all.body.payload.length, 2)
})

test('productos: validaciones → 400', async () => {
  for (const body of [
    {},
    { name: '', price: 10 },
    { name: 'x', price: -1 },
    { name: 'x', price: '10' },
    { name: 'x', price: 10, stock: 1.5 },
    { name: 'x', price: 10, stock: -2 }
  ]) {
    const r = await call('POST', '/api/products', body)
    assert.equal(r.status, 400, JSON.stringify(body))
    assert.equal(r.body.status, 'error')
  }
})

test('productos: update de stock recalcula el status', async () => {
  const created = await call('POST', '/api/products', { name: 'Se agota', price: 5, stock: 1 })
  const id = created.body.payload._id
  const r = await call('PUT', `/api/products/${id}`, { stock: 0 })
  assert.equal(r.status, 200)
  assert.equal(r.body.payload.status, PRODUCT_STATUS.OUT_OF_STOCK)
  const back = await call('PUT', `/api/products/${id}`, { stock: 3 })
  assert.equal(back.body.payload.status, PRODUCT_STATUS.AVAILABLE)
})

test('productos: update sin campos válidos → 400; inexistente → 404; id inválido → 404', async () => {
  const id = (await call('POST', '/api/products', { name: 'P', price: 1, stock: 1 })).body.payload._id
  assert.equal((await call('PUT', `/api/products/${id}`, { status: 'available' })).status, 400)
  assert.equal((await call('PUT', `/api/products/${'9'.repeat(24)}`, { price: 2 })).status, 404)
  assert.equal((await call('GET', '/api/products/abc')).status, 404)
})

test('productos: delete → 200 y luego 404', async () => {
  const id = (await call('POST', '/api/products', { name: 'Borrar', price: 1, stock: 1 })).body.payload._id
  assert.equal((await call('DELETE', `/api/products/${id}`)).status, 200)
  assert.equal((await call('GET', `/api/products/${id}`)).status, 404)
  assert.equal((await call('DELETE', `/api/products/${id}`)).status, 404)
})

test('usuarios: alta → 201, rol por defecto USER, sin password en la respuesta', async () => {
  const r = await call('POST', '/api/users', {
    firstName: 'Ana', lastName: 'Pérez', email: 'Ana@Mail.com', password: 'Clave1234'
  })
  assert.equal(r.status, 201)
  assert.equal(r.body.payload.role, USER_ROLES.USER)
  assert.equal(r.body.payload.email, 'ana@mail.com')
  assert.equal('password' in r.body.payload, false)
  // Se guardó hasheada, no en texto plano
  assert.notEqual(users[0].password, 'Clave1234')
  assert.match(users[0].password, /^\$2[aby]\$/)
})

test('usuarios: email duplicado → 409', async () => {
  const r = await call('POST', '/api/users', {
    firstName: 'Otra', lastName: 'Persona', email: 'ana@mail.com', password: 'Clave1234'
  })
  assert.equal(r.status, 409)
})

test('usuarios: validaciones → 400 (email, password corta, rol inválido)', async () => {
  const base = { firstName: 'A', lastName: 'B', email: 'a@b.com', password: 'Clave1234' }
  for (const patch of [{ email: 'malo' }, { password: '123' }, { role: 'superadmin' }, { firstName: '' }]) {
    const r = await call('POST', '/api/users', { ...base, ...patch })
    assert.equal(r.status, 400, JSON.stringify(patch))
  }
})

test('usuarios: admin permitido; listado y detalle no exponen password', async () => {
  const created = await call('POST', '/api/users', {
    firstName: 'Admin', lastName: 'Root', email: 'admin@mail.com', password: 'Clave1234', role: USER_ROLES.ADMIN
  })
  assert.equal(created.status, 201)
  assert.equal(created.body.payload.role, USER_ROLES.ADMIN)

  const list = await call('GET', '/api/users')
  assert.ok(list.body.payload.every((u) => !('password' in u)))
  const one = await call('GET', `/api/users/${created.body.payload._id}`)
  assert.equal(one.status, 200)
  assert.equal('password' in one.body.payload, false)
  assert.equal((await call('GET', `/api/users/${'8'.repeat(24)}`)).status, 404)
})

test('errores: ruta inexistente → 404, JSON roto → 400, error inesperado → 500 genérico', async () => {
  assert.equal((await call('GET', '/api/nada')).status, 404)
  assert.equal((await call('POST', '/api/products', '{roto')).status, 400)

  const original = productRepository.getAll
  const originalError = console.error
  console.error = () => {}
  productRepository.getAll = async () => { throw new Error('boom secreto de DB') }
  const r = await call('GET', '/api/products')
  productRepository.getAll = original
  console.error = originalError
  assert.equal(r.status, 500)
  assert.equal(r.body.message, 'Error interno del servidor')
  assert.ok(!JSON.stringify(r.body).includes('boom'))
})
