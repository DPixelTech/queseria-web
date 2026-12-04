import 'dotenv/config'
import mongoose from 'mongoose'

const COLECCIONES_A_LIMPIAR = [
  'productos',
  'ventas',
  'compras',
  'movimientostocks',
  'solicitudproductos',
  'notificacions',
  'cierrecajas',
]

async function main() {
  if (!process.argv.includes('--confirm')) {
    console.error('Ejecución cancelada: debes confirmar explícitamente pasando --confirm.')
    console.error('Ejemplo: npm run reset:db -- --confirm')
    process.exit(1)
  }

  const uri = process.env.MONGO_URI
  if (!uri) {
    console.error('Error: MONGO_URI no está definido en el archivo .env.')
    process.exit(1)
  }

  await mongoose.connect(uri)
  try {
    const db = mongoose.connection.db
    console.log('Conectado a MongoDB. Limpiando colecciones operativas...')

    let totalEliminados = 0
    for (const nombre of COLECCIONES_A_LIMPIAR) {
      const resultado = await db.collection(nombre).deleteMany({})
      const cantidad = resultado?.deletedCount ?? 0
      totalEliminados += cantidad
      console.log(`- ${nombre}: ${cantidad} registros eliminados`)
    }

    console.log(`Listo. Total eliminado: ${totalEliminados} registros. La colección "usuarios" se conservó intacta.`)
  } finally {
    await mongoose.disconnect()
  }
}

main().catch((err) => {
  console.error('Error al limpiar la base de datos:', err)
  process.exit(1)
})
