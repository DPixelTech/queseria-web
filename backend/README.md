# LA QUESERÍA — Backend API

API REST y lógica de servidor de **LA QUESERÍA**, construida con Node.js, Express y Mongoose conectada a MongoDB para gestionar usuarios y roles, catálogo de productos, inventario y movimientos de stock, compras, punto de venta, cierres de caja, solicitudes, notificaciones y reportes.

---

## 1. Requisitos previos

- **Node.js** `>= 20` (ver `engines` en `package.json`)
- **npm**
- Acceso a una base de datos **MongoDB / MongoDB Atlas**
- Cuenta de **Cloudinary** (opcional/requerida si se suben imágenes y comprobantes a la nube)

---

## 2. Instalación

```bash
cd backend
npm install
```

---

## 3. Variables de entorno

Copia el archivo de ejemplo `.env.example` a `.env` en la carpeta `backend/` y completa los valores correspondientes:

```bash
cp .env.example .env
```

En Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

### Descripción de variables

| Variable | Descripción |
| --- | --- |
| `PORT` | Puerto en el que escucha el servidor HTTP (por ejemplo, `5000`). |
| `FRONTEND_URL` | URL permitida por CORS para el frontend (por ejemplo, `http://localhost:5173`). |
| `MONGO_URI` | Cadena de conexión a MongoDB Atlas. |
| `JWT_SECRET` | Secreto criptográfico para firmar los tokens de sesión JWT. |
| `JWT_EXPIRES_IN` | Duración de cada sesión JWT (por ejemplo, `8h`, `12h`, `1d`). |
| `CLOUDINARY_CLOUD_NAME` | Nombre del cloud en Cloudinary para almacenamiento de archivos. |
| `CLOUDINARY_API_KEY` | API Key de Cloudinary. |
| `CLOUDINARY_API_SECRET` | API Secret de Cloudinary. |
| `ADMIN_NOMBRE` | Nombre del primer administrador al ejecutar `npm run seed:admin`. |
| `ADMIN_CORREO` | Correo del primer administrador al ejecutar `npm run seed:admin`. |
| `ADMIN_PASSWORD` | Contraseña del primer administrador al ejecutar `npm run seed:admin`. |
| `CODIGO_ADMIN` | Código de autorización para registrar cuentas con rol `admin`. |
| `CODIGO_JEFE` | Código de autorización para registrar cuentas con rol `jefe`. |
| `CODIGO_EMPLEADO` | Código de autorización para registrar cuentas con rol `empleado`. |

---

## 4. Comandos principales

- **Desarrollo** (con recarga automática vía `nodemon`):
  ```bash
  npm run dev
  ```
- **Producción**:
  ```bash
  npm start
  ```
- **Pruebas**:
  ```bash
  npm test
  ```
- **Crear primer administrador** (usa `ADMIN_*` del `.env`):
  ```bash
  npm run seed:admin
  ```
- **Revisar configuración de `.env`**:
  ```bash
  npm run revisar:env
  ```
- **Limpiar colecciones operativas de la base de datos** (conserva intacta la colección `usuarios`; requiere confirmación explícita):
  ```bash
  npm run reset:db -- --confirm
  ```

---

## 5. Estructura de carpetas

```text
backend/
├── config/        # Conexión a MongoDB y configuración de servicios externos
├── controllers/   # Controladores de las rutas HTTP
├── middlewares/   # Autenticación JWT, control de roles, manejo de errores y uploads
├── models/        # Esquemas y modelos de Mongoose
├── routes/        # Definición de endpoints de la API
├── scripts/       # Utilidades de mantenimiento (revisarEnv, migrarBaseDeDatos, resetDatabase)
├── seed/          # Script inicial para crear el usuario administrador
├── services/      # Lógica de negocio (ventas, inventario, reportes, cierres, etc.)
├── tests/         # Pruebas unitarias y de integración con node:test
└── utils/         # Funciones auxiliares y validaciones
```

---

## 6. Notas de despliegue

- Configura todas las variables de entorno del `.env` en tu plataforma de despliegue (Render, Railway, Fly.io, VPS, etc.) sin subir el archivo `.env` al repositorio.
- Asegúrate de que `FRONTEND_URL` coincida exactamente con el dominio público del frontend para que CORS permita las peticiones.
- En MongoDB Atlas, habilita el acceso de red (IP allowlist) para el servidor donde se ejecute el backend.
- Utiliza `npm start` como comando de arranque en producción.
