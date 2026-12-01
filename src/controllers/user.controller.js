import { HTTP_STATUS } from '../constants/index.js'
import { userService } from '../services/user.service.js'

// Único punto de entrada HTTP: lee req, llama al Service y responde con el status adecuado.

export const getUsers = async (req, res) => {
  const users = await userService.getAll()
  res.status(HTTP_STATUS.OK).json({ status: 'success', payload: users })
}

export const getUserById = async (req, res) => {
  const user = await userService.getById(req.params.id)
  res.status(HTTP_STATUS.OK).json({ status: 'success', payload: user })
}

export const createUser = async (req, res) => {
  const user = await userService.create(req.body)
  res.status(HTTP_STATUS.CREATED).json({ status: 'success', payload: user })
}
