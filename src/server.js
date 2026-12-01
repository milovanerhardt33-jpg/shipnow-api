const start = async () => {
  // Import dinámico: si falta una variable de entorno, se muestra solo el mensaje claro (sin stack).
  const { config } = await import('./config/env.config.js')
  const { connectDB } = await import('./config/database.js')
  const { default: app } = await import('./app.js')

  await connectDB()
  app.listen(config.port, () => {
    console.log(`Servidor escuchando en el puerto ${config.port} (${config.nodeEnv})`)
  })
}

start().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
