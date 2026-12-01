import { test } from 'node:test'
import assert from 'node:assert/strict'

process.env.PORT = '3000'
process.env.MONGODB_URI = 'mongodb://no-se-usa'
process.env.NODE_ENV = 'test'

const { ProductModel } = await import('../src/models/product.model.js')
const { UserModel } = await import('../src/models/user.model.js')
const { productRepository } = await import('../src/repositories/product.repository.js')
const { userRepository } = await import('../src/repositories/user.repository.js')
const { ConflictError } = await import('../src/utils/errors.js')

// Se reemplazan los métodos de Mongoose para comprobar QUÉ pide el Repository (filtros, proyección, orden).

test('ProductRepository.getAll: aplica filtro, proyección sin __v, orden por fecha y lean', async () => {
  const calls = {}
  const original = ProductModel.find
  ProductModel.find = (filter, projection) => {
    calls.filter = filter
    calls.projection = projection
    return { sort: (s) => { calls.sort = s; return { lean: async () => { calls.lean = true; return [] } } } }
  }
  await productRepository.getAll({ status: 'available' })
  ProductModel.find = original
  assert.deepEqual(calls.filter, { status: 'available' })
  assert.deepEqual(calls.projection, { __v: 0 })
  assert.deepEqual(calls.sort, { createdAt: -1 })
  assert.equal(calls.lean, true)
})

test('ids inválidos devuelven null sin consultar la base', async () => {
  const boom = () => { throw new Error('no debería consultar') }
  const saved = [ProductModel.findById, ProductModel.findByIdAndUpdate, ProductModel.findByIdAndDelete, UserModel.findById]
  ProductModel.findById = ProductModel.findByIdAndUpdate = ProductModel.findByIdAndDelete = UserModel.findById = boom
  assert.equal(await productRepository.getById('abc'), null)
  assert.equal(await productRepository.update('abc', {}), null)
  assert.equal(await productRepository.delete('abc'), null)
  assert.equal(await userRepository.getById('abc'), null)
  ;[ProductModel.findById, ProductModel.findByIdAndUpdate, ProductModel.findByIdAndDelete, UserModel.findById] = saved
})

test('UserRepository: las lecturas excluyen password', async () => {
  const calls = []
  const originalFind = UserModel.find
  const originalFindOne = UserModel.findOne
  UserModel.find = (f, p) => { calls.push(p); return { sort: () => ({ lean: async () => [] }) } }
  UserModel.findOne = (f, p) => { calls.push(p); return { lean: async () => null } }
  await userRepository.getAll()
  await userRepository.getByEmail('a@b.com')
  UserModel.find = originalFind
  UserModel.findOne = originalFindOne
  assert.ok(calls.every((p) => p.password === 0))
})

test('UserRepository.create: traduce el error 11000 de Mongo a ConflictError', async () => {
  const original = UserModel.create
  UserModel.create = async () => { const e = new Error('dup'); e.code = 11000; throw e }
  await assert.rejects(() => userRepository.create({}), ConflictError)
  UserModel.create = original
})
