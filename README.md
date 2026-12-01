# ShipNow API

API inicial de **ShipNow** (Backend III · Pre-entrega Módulo 1), organizada con una arquitectura profesional por capas **Controller → Service → Repository**, con configuración de entorno validada al arranque.

Stack: Node.js (ESM) · Express 5 · MongoDB + Mongoose · dotenv · bcryptjs.

## Cómo correrlo localmente

Requisitos: Node.js 20 o superior y una base MongoDB (local o [Atlas](https://www.mongodb.com/atlas)).

```bash
git clone <URL-de-este-repositorio>
cd shipnow-api
npm install
cp .env.example .env      # en PowerShell: Copy-Item .env.example .env
```

Completá el `.env` (el archivo `.env` **no** se sube al repositorio):

| Variable | Descripción | Ejemplo |
|---|---|---|
| `PORT` | Puerto del servidor (1–65535) | `8080` |
| `MONGODB_URI` | Cadena de conexión a MongoDB | `mongodb://127.0.0.1:27017/shipnow` |
| `NODE_ENV` | `development`, `production` o `test` | `development` |

Después:

```bash
npm run dev      # desarrollo, con recarga automática (nodemon)
npm start        # ejecución normal
npm test         # tests (no necesitan base de datos)
```

Si falta una variable crítica la app **no arranca** y explica por qué:

```
Faltan variables de entorno obligatorias: MONGODB_URI. Copiá .env.example como .env y completá los valores.
```

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/health` | Estado del servicio |
| GET | `/api/products` | Lista productos **con stock**. `?includeOutOfStock=true` incluye los agotados |
| GET | `/api/products/:id` | Detalle de un producto |
| POST | `/api/products` | Crea un producto (`name`, `price`, `stock`, `description?`) |
| PUT | `/api/products/:id` | Actualiza `name`, `description`, `price`, `stock` |
| DELETE | `/api/products/:id` | Elimina un producto |
| GET | `/api/users` | Lista usuarios (sin contraseñas) |
| GET | `/api/users/:id` | Detalle de un usuario |
| POST | `/api/users` | Crea un usuario (`firstName`, `lastName`, `email`, `password`, `role?`) |

Todas las respuestas usan el formato `{ "status": "success", "payload": ... }` y los errores `{ "status": "error", "message": "..." }` con el código HTTP correspondiente (400, 404, 409, 500).

Ejemplo:

```bash
curl -X POST http://localhost:8080/api/products \
  -H "Content-Type: application/json" \
  -d '{"name":"Caja mediana","price":2500,"stock":10}'
```

## Estructura

```
src/
├── config/          env.config.js (valida el entorno) · database.js (conexión a MongoDB)
├── constants/       roles, estados de producto y códigos HTTP (Object.freeze)
├── models/          solo esquemas de Mongoose
├── repositories/    único lugar que conoce Mongoose/MongoDB
├── services/        lógica de negocio
├── controllers/     única puerta de entrada HTTP (req/res)
├── routes/          solo conectan el path con el método del Controller
├── middlewares/     manejo central de errores
├── utils/           errores con código HTTP (AppError y derivados)
├── app.js           arma Express
└── server.js        arranque: valida entorno → conecta DB → escucha
```

Flujo de dependencias: `routes → controller → service → repository → model`. Ninguna capa salta a otra: el Controller nunca importa Mongoose ni modelos, y el Service nunca toca `req`/`res`.

## Por qué separé así la lógica entre Service y Repository

**Repository: cómo se guardan y se buscan los datos.** Es el único que importa los modelos de Mongoose. Encapsula detalles de acceso para que el resto de la app no los repita ni los conozca: orden por defecto (más nuevos primero), proyecciones (nunca se devuelve `__v`, y en usuarios **nunca** el hash de la contraseña), `lean()`, ids inválidos (devuelve `null` en vez de dejar que Mongoose lance un `CastError`) y la traducción del error `11000` de MongoDB (índice único) a un `ConflictError`. No decide nada del negocio.

**Service: qué reglas del negocio aplican.** No sabe si los datos viven en MongoDB, en otra base o en memoria. Ejemplos de reglas que viven acá:
- El **estado del producto se deriva del stock** (`stock > 0` → `available`, `stock = 0` → `out_of_stock`): el cliente no puede forzarlo.
- El listado público **oculta los productos sin stock**, salvo que se pida explícitamente.
- Validaciones de entrada (precio ≥ 0, stock entero ≥ 0, email válido, contraseña mínima, rol permitido).
- Los usuarios se guardan con la contraseña **hasheada** (bcrypt) y el email debe ser único.

Si mañana cambia la base de datos, solo se toca el Repository; si cambia una regla (por ejemplo, qué se considera "agotado"), solo se toca el Service. El Controller se mantiene mínimo: traduce HTTP a llamadas al Service y devuelve el status adecuado.

## Otras decisiones

- **Sin `process.env` fuera de `src/config/env.config.js`.** El resto de la app importa el objeto `config` ya validado y congelado.
- **Constantes en vez de strings sueltos**: `USER_ROLES`, `PRODUCT_STATUS` y `HTTP_STATUS` en `src/constants/index.js`.
- **Errores**: los Services lanzan `BadRequestError`, `NotFoundError` o `ConflictError`; un middleware central los convierte en respuesta. Los errores inesperados devuelven un 500 genérico y el detalle solo se registra en el servidor. Express 5 captura las promesas rechazadas de los handlers `async`, por eso los Controllers no necesitan `try/catch`.
- **bcryptjs** (JavaScript puro) en lugar de `bcrypt` para evitar problemas de compilación nativa al instalar.
- **Tests** (`npm test`): validación del entorno, endpoints con un almacén en memoria en lugar de los Repositories, y los Repositories con los métodos de Mongoose reemplazados.

## Link del repositorio

<https://github.com/milovanerhardt33-jpg/shipnow-api>
