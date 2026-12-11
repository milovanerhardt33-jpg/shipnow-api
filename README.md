# ShipNow API

API de **ShipNow** (Backend III · Pre-entrega Módulo 1 y Módulo 2: mocking), organizada con una arquitectura profesional por capas **Controller → Service → Repository**, con configuración de entorno validada al arranque.

Stack: Node.js (ESM) · Express 5 · MongoDB + Mongoose · dotenv · bcryptjs · @faker-js/faker.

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
| GET | `/api/orders` | Lista pedidos (con el cliente poblado) |
| GET | `/api/deliveries` | Lista entregas (con pedido y repartidor poblados) |
| — | `/api/mocks/...` | Datos simulados y carga de datos de prueba (ver más abajo) |

Todas las respuestas usan el formato `{ "status": "success", "payload": ... }` y los errores `{ "status": "error", "message": "..." }` con el código HTTP correspondiente (400, 404, 409, 500).

Ejemplo:

```bash
curl -X POST http://localhost:8080/api/products \
  -H "Content-Type: application/json" \
  -d '{"name":"Caja mediana","price":2500,"stock":10}'
```

## Mocking y carga de datos de prueba (`/api/mocks`)

El módulo genera datos simulados (con [Faker](https://fakerjs.dev), en español) para **usuarios, repartidores, pedidos y entregas**, sin cargarlos a mano. Hay dos modos:

- **GET** → devuelve datos simulados y **no guarda nada** en la base.
- **POST / DELETE** → modifican MongoDB de forma **controlada** (ver reglas abajo).

### Modelo de datos y relaciones

| Entidad | Campos principales | Valores válidos (constantes) |
|---|---|---|
| **Usuario** (`users`) | `firstName`, `lastName`, `email`, `role` | `USER_ROLES`: `user` (cliente), `courier` (repartidor), `admin` |
| **Pedido** (`orders`) | `user`, `origin`, `destination`, `packageWeightKg`, `price`, `status`, `priority` | `ORDER_STATUS`: `pending`, `assigned`, `in_transit`, `delivered`, `cancelled` · `ORDER_PRIORITY`: `low`, `medium`, `high`, `urgent` |
| **Entrega** (`deliveries`) | `order`, `courier`, `status`, `assignedAt`, `deliveredAt` | `DELIVERY_STATUS`: `unassigned`, `assigned`, `in_transit`, `delivered` |

Un **repartidor es un usuario con rol `courier`** (no hay un modelo aparte). Todos los valores salen de `src/constants/index.js`; no hay strings escritos a mano.

Reglas de coherencia que respeta el generador:
- Cada **pedido** pertenece a un usuario con rol `user`.
- Cada **entrega** pertenece a un pedido existente (una por pedido).
- La entrega acompaña el estado del pedido: `pending → unassigned` (sin repartidor), `assigned → assigned`, `in_transit → in_transit`, `delivered → delivered`.
- Solo las entregas **ya asignadas** tienen repartidor, y siempre es un usuario con rol `courier`.
- Los pedidos `cancelled` **no tienen entrega**.
- `deliveredAt` nunca es anterior a `assignedAt`.
- Si no hay repartidores, los pedidos quedan solo en `pending` o `cancelled`.

### Endpoints

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/mocks/users?qty=2` | Usuarios simulados (mezcla de clientes y repartidores). Opcional: `role=user\|courier\|admin` |
| GET | `/api/mocks/couriers?qty=3` | Repartidores simulados (rol `courier`) |
| GET | `/api/mocks/orders?qty=5` | Pedidos simulados (ya relacionados con usuarios simulados) |
| GET | `/api/mocks/deliveries?qty=5` | Entregas simuladas (una por pedido no cancelado) |
| GET | `/api/mocks/dataset?users=5&couriers=2&orders=10` | Dataset completo y relacionado: `{ users, couriers, orders, deliveries }` |
| POST | `/api/mocks/seed?qty=10` | **Inserta** `qty` usuarios en MongoDB y responde `{ "insertados": 10, "coleccion": "users" }` |
| POST | `/api/mocks/seed/dataset?users=5&couriers=2&orders=10` | **Inserta** un dataset relacionado (usuarios y repartidores → pedidos → entregas) |
| DELETE | `/api/mocks/seed` | **Borra solo** los datos de prueba (los marcados con `isMock: true`) |

Parámetros: `qty` vale 10 por defecto, y todas las cantidades van de 1 a **100** (en `users`, `couriers` y `orders` del dataset se admite 0). Un valor inválido responde `400`. Los GET de pedidos y entregas generan por detrás los usuarios y repartidores necesarios, así que los ids de referencia son coherentes dentro de cada respuesta.

### Cómo probarlo

1. Levantá el servidor (`npm run dev`) con el `.env` configurado.
2. Datos simulados, sin tocar la base:
   ```bash
   curl "http://localhost:8080/api/mocks/users?qty=2"
   curl "http://localhost:8080/api/mocks/dataset?users=3&couriers=2&orders=6"
   ```
   Ejemplo de respuesta de `users?qty=2`:
   ```json
   [
     { "_id": "6759...", "firstName": "Ana", "lastName": "Pérez", "email": "ana.perez.k3x9a@test.com", "role": "user", "isMock": true },
     { "_id": "6759...", "firstName": "Luis", "lastName": "Gómez", "email": "luis.gomez.q8w2d@test.com", "role": "courier", "isMock": true }
   ]
   ```
3. Cargar datos de prueba en MongoDB:
   ```bash
   curl -X POST "http://localhost:8080/api/mocks/seed?qty=10"
   # → { "insertados": 10, "coleccion": "users" }

   curl -X POST "http://localhost:8080/api/mocks/seed/dataset?users=5&couriers=2&orders=10"
   # → { "insertados": 25, "colecciones": { "users": 7, "orders": 10, "deliveries": 8 } }
   ```
   Para ver lo cargado: `GET /api/users`, `GET /api/orders` y `GET /api/deliveries` (o MongoDB Atlas / Compass).
4. Limpiar cuando termines: `curl -X DELETE http://localhost:8080/api/mocks/seed`

En PowerShell conviene usar `curl.exe` (o `Invoke-RestMethod`), porque `curl` es un alias de otro comando. También funcionan desde Postman.

### Carga controlada: qué la limita

- **Bloqueada en producción:** con `NODE_ENV=production`, `POST` y `DELETE` responden `403`. Los `GET` siguen funcionando porque no tocan la base.
- **Cantidades acotadas** (máximo 100 por request) y validadas antes de generar nada.
- **Todo lo creado queda marcado** con `isMock: true`; el `DELETE` borra solo eso y nunca toca datos reales.
- **Contraseña de los usuarios de prueba:** todos se guardan con `Test1234` (hasheada con bcrypt, nunca en texto plano ni en las respuestas).
- Los `GET` nunca llaman a la base de datos.

### Cómo está repartido el módulo en capas

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Router | `routes/mock.routes.js` | Solo conecta cada path con su método del Controller |
| Controller | `controllers/mock.controller.js` | Lee la query, llama al Service y responde con el status adecuado |
| Service | `services/mock.service.js` | Valida cantidades, arma datos **relacionados y coherentes**, aplica el bloqueo en producción y orquesta la inserción |
| Factories | `utils/mock.factories.js` | Funciones puras que generan **una** entidad con la forma de su modelo (sin base de datos ni HTTP) |
| Repository | `repositories/{user,order,delivery}.repository.js` | `insertMany` y `deleteMocks`: el único lugar que usa Mongoose |
| Modelos | `models/{user,order,delivery}.model.js` | Solo esquemas |

## Estructura

```
src/
├── config/          env.config.js (valida el entorno) · database.js (conexión a MongoDB)
├── constants/       roles, estados de producto y códigos HTTP (Object.freeze)
├── models/          solo esquemas de Mongoose (user, product, order, delivery)
├── repositories/    único lugar que conoce Mongoose/MongoDB
├── services/        lógica de negocio
├── controllers/     única puerta de entrada HTTP (req/res)
├── routes/          solo conectan el path con el método del Controller
├── middlewares/     manejo central de errores
├── utils/           errores con código HTTP · mock.factories.js (generadores de datos simulados)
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
- **Tests** (`npm test`): validación del entorno, endpoints con un almacén en memoria en lugar de los Repositories, los Repositories con los métodos de Mongoose reemplazados y el módulo de mocking (relaciones, constantes, validación contra los esquemas reales, bloqueo en producción).

## Link del repositorio

<https://github.com/milovanerhardt33-jpg/shipnow-api>
