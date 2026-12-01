import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const configUrl = pathToFileURL(resolve('src/config/env.config.js')).href
// cwd vacío: dotenv no encuentra ningún .env real.
const emptyDir = mkdtempSync(join(tmpdir(), 'shipnow-env-'))

const run = (env) =>
  spawnSync(process.execPath, ['-e', `import('${configUrl}').then(m => console.log(JSON.stringify(m.config)))`], {
    cwd: emptyDir,
    env: { PATH: process.env.PATH, ...env },
    encoding: 'utf8'
  })

test('sin variables: falla y nombra las tres que faltan', () => {
  const result = run({})
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /PORT, MONGODB_URI, NODE_ENV/)
})

test('sin MONGODB_URI: falla nombrando solo esa variable', () => {
  const result = run({ PORT: '3000', NODE_ENV: 'development' })
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /Faltan variables de entorno obligatorias: MONGODB_URI\./)
})

test('PORT inválido: falla', () => {
  const result = run({ PORT: 'abc', MONGODB_URI: 'mongodb://x', NODE_ENV: 'development' })
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /PORT inválido/)
})

test('NODE_ENV inválido: falla', () => {
  const result = run({ PORT: '3000', MONGODB_URI: 'mongodb://x', NODE_ENV: 'otro' })
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /NODE_ENV inválido/)
})

test('configuración válida: exporta el objeto ya tipado', () => {
  const result = run({ PORT: '3000', MONGODB_URI: 'mongodb://x', NODE_ENV: 'production' })
  assert.equal(result.status, 0)
  assert.deepEqual(JSON.parse(result.stdout), {
    port: 3000,
    mongodbUri: 'mongodb://x',
    nodeEnv: 'production',
    isProduction: true
  })
})
