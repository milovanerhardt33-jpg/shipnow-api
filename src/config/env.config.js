import 'dotenv/config'

// ÚNICO lugar de la app que lee process.env.
// Si falta una variable crítica o tiene un valor inválido, se lanza un error
// descriptivo y la aplicación no arranca.

const REQUIRED_VARS = ['PORT', 'MONGODB_URI', 'NODE_ENV']
const VALID_ENVIRONMENTS = ['development', 'production', 'test']

const readEnv = (name) => (process.env[name] ?? '').trim()

export const loadConfig = () => {
  const missing = REQUIRED_VARS.filter((name) => !readEnv(name))

  if (missing.length > 0) {
    throw new Error(
      `Faltan variables de entorno obligatorias: ${missing.join(', ')}. ` +
        'Copiá .env.example como .env y completá los valores.'
    )
  }

  const port = Number(readEnv('PORT'))
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `PORT inválido ("${readEnv('PORT')}"): tiene que ser un número entero entre 1 y 65535.`
    )
  }

  const nodeEnv = readEnv('NODE_ENV')
  if (!VALID_ENVIRONMENTS.includes(nodeEnv)) {
    throw new Error(
      `NODE_ENV inválido ("${nodeEnv}"): los valores permitidos son ${VALID_ENVIRONMENTS.join(', ')}.`
    )
  }

  return Object.freeze({
    port,
    mongodbUri: readEnv('MONGODB_URI'),
    nodeEnv,
    isProduction: nodeEnv === 'production'
  })
}

// Se valida una sola vez, al importar el módulo (arranque de la app).
export const config = loadConfig()
