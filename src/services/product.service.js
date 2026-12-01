import { PRODUCT_STATUS } from '../constants/index.js'
import { productRepository } from '../repositories/product.repository.js'
import { BadRequestError, NotFoundError } from '../utils/errors.js'

// Lógica de negocio de productos. No conoce Mongoose ni req/res.

// Regla de negocio: el estado se deriva del stock, no lo decide el cliente.
const statusFromStock = (stock) => (stock > 0 ? PRODUCT_STATUS.AVAILABLE : PRODUCT_STATUS.OUT_OF_STOCK)

const isNonNegativeInteger = (value) => Number.isInteger(value) && value >= 0

const validateName = (name) => {
  if (typeof name !== 'string' || !name.trim()) {
    throw new BadRequestError('El nombre es obligatorio')
  }
}

const validatePrice = (price) => {
  if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) {
    throw new BadRequestError('El precio debe ser un número mayor o igual a 0')
  }
}

const validateStock = (stock) => {
  if (!isNonNegativeInteger(stock)) {
    throw new BadRequestError('El stock debe ser un entero mayor o igual a 0')
  }
}

class ProductService {
  // Por defecto solo se listan los productos con stock. Con includeOutOfStock=true se ven todos.
  async getAll({ includeOutOfStock = false } = {}) {
    const filter = includeOutOfStock ? {} : { status: PRODUCT_STATUS.AVAILABLE }
    return productRepository.getAll(filter)
  }

  async getById(id) {
    const product = await productRepository.getById(id)
    if (!product) throw new NotFoundError('Producto no encontrado')
    return product
  }

  async create({ name, description, price, stock = 0 } = {}) {
    validateName(name)
    validatePrice(price)
    validateStock(stock)

    return productRepository.create({
      name,
      description,
      price,
      stock,
      status: statusFromStock(stock)
    })
  }

  async update(id, changes = {}) {
    const allowed = {}

    if (changes.name !== undefined) {
      validateName(changes.name)
      allowed.name = changes.name
    }
    if (changes.description !== undefined) allowed.description = changes.description
    if (changes.price !== undefined) {
      validatePrice(changes.price)
      allowed.price = changes.price
    }
    if (changes.stock !== undefined) {
      validateStock(changes.stock)
      allowed.stock = changes.stock
      allowed.status = statusFromStock(changes.stock)
    }

    if (Object.keys(allowed).length === 0) {
      throw new BadRequestError('No hay campos válidos para actualizar')
    }

    const product = await productRepository.update(id, allowed)
    if (!product) throw new NotFoundError('Producto no encontrado')
    return product
  }

  async delete(id) {
    const product = await productRepository.delete(id)
    if (!product) throw new NotFoundError('Producto no encontrado')
    return product
  }
}

export const productService = new ProductService()
