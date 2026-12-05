# LA QUESERÍA — Sistema de Punto de Venta e Inventario

Sistema web integral para la gestión de **LA QUESERÍA**: catálogo de productos, inventario con trazabilidad de movimientos, compras y comprobantes, punto de venta (POS) con impresión térmica de 80 mm, cierre de caja, solicitudes de productos, notificaciones en tiempo real y reportes ejecutivos (mensuales y semanales) con exportación a CSV y PDF.

---

## Tecnologías utilizadas

- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router DOM
- **Backend:** Node.js (>= 20), Express 5, Mongoose 9, JWT (`jsonwebtoken`), `bcryptjs`, `multer`, `helmet`, `cors`
- **Base de datos y almacenamiento:** MongoDB Atlas y Cloudinary

---

## Variables de entorno requeridas

### Backend (`backend/.env`)
Copia `backend/.env.example` a `backend/.env`:
- `PORT`: Puerto del servidor HTTP (ej. `5000`)
- `FRONTEND_URL`: URL del frontend permitida por CORS (ej. `http://localhost:5173`)
- `MONGO_URI`: URI de conexión a MongoDB Atlas
- `JWT_SECRET`: Secreto para firmar tokens JWT
- `JWT_EXPIRES_IN`: Duración de la sesión (ej. `8h`, `1d`)
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: Credenciales de Cloudinary
- `ADMIN_NOMBRE`, `ADMIN_CORREO`, `ADMIN_PASSWORD`: Datos iniciales para `npm run seed:admin`
- `CODIGO_ADMIN`, `CODIGO_JEFE`, `CODIGO_EMPLEADO`: Códigos de registro por rol

Para más detalle, consulta [backend/README.md](./backend/README.md).

### Frontend (`frontend/.env`)
Copia `frontend/.env.example` a `frontend/.env`:
- `VITE_API_URL`: URL base de la API del backend (ej. `http://localhost:5000/api`)
- `VITE_CLOUDINARY_CLOUD_NAME`: Nombre del cloud de Cloudinary

---

## Instalación y ejecución en local

### 1. Backend
```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

### 2. Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

### 3. Verificación y compilación
```bash
# Pruebas del backend
cd backend && npm test

# Pruebas, lint y build de producción del frontend
cd frontend && npm test && npm run lint && npm run build
```
