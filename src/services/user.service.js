import bcrypt from 'bcryptjs'
import { USER_ROLES } from '../constants/index.js'
import { userRepository } from '../repositories/user.repository.js'
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js'

// Lógica de negocio de usuarios. No conoce Mongoose ni req/res.

const SALT_ROUNDS = 10
const MIN_PASSWORD_LENGTH = 8
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const requireText = (value, label) => {
  if (typeof value !== 'string' || !value.trim()) {
    throw new BadRequestError(`${label} es obligatorio`)
  }
}

class UserService {
  async getAll() {
    return userRepository.getAll()
  }

  async getById(id) {
    const user = await userRepository.getById(id)
    if (!user) throw new NotFoundError('Usuario no encontrado')
    return user
  }

  async create({ firstName, lastName, email, password, role } = {}) {
    requireText(firstName, 'El nombre')
    requireText(lastName, 'El apellido')

    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      throw new BadRequestError('El email no es válido')
    }
    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
      throw new BadRequestError(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`)
    }
    if (role !== undefined && !Object.values(USER_ROLES).includes(role)) {
      throw new BadRequestError(`Rol inválido. Valores permitidos: ${Object.values(USER_ROLES).join(', ')}`)
    }

    if (await userRepository.getByEmail(email)) {
      throw new ConflictError('Ya existe un usuario con ese email')
    }

    // La contraseña se guarda siempre hasheada.
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS)

    return userRepository.create({
      firstName,
      lastName,
      email,
      password: hashedPassword,
      role: role ?? USER_ROLES.USER
    })
  }
}

export const userService = new UserService()
