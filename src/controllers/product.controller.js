import { HTTP_STATUS } from '../constants/index.js'
import { productService } from '../services/product.service.js'

// Único punto de entrada HTTP: lee req, llama al Service y responde con el status adecuado.
// No importa Mongoose ni modelos. Los errores llegan al middleware de errores (Express 5).

export const getProducts = async (req, res) => {
  const includeOutOfStock = req.query.includeOutOfStock === 'true'
  const products = await productService.getAll({ includeOutOfStock })
  res.status(HTTP_STATUS.OK).json({ status: 'success', payload: products })
}

export const getProductById = async (req, res) => {
  const product = await productService.getById(req.params.id)
  res.status(HTTP_STATUS.OK).json({ status: 'success', payload: product })
}

export const createProduct = async (req, res) => {
  const product = await productService.create(req.body)
  res.status(HTTP_STATUS.CREATED).json({ status: 'success', payload: product })
}

export const updateProduct = async (req, res) => {
  const product = await productService.update(req.params.id, req.body)
  res.status(HTTP_STATUS.OK).json({ status: 'success', payload: product })
}

export const deleteProduct = async (req, res) => {
  const product = await productService.delete(req.params.id)
  res.status(HTTP_STATUS.OK).json({ status: 'success', payload: product })
}
