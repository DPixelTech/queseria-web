import { Router } from "express";
import authRoutes from "./auth.js";
import categoriasRoutes from "./categorias.js";
import cierresRoutes from "./cierres.js";
import comprasRoutes from "./compras.js";
import imagenesRoutes from "./imagenes.js";
import notificacionesRoutes from "./notificaciones.js";
import productosRoutes from "./productos.js";
import reportesRoutes from "./reportes.js";
import solicitudesRoutes from "./solicitudes.js";
import usuariosRoutes from "./usuarios.js";
import ventasRoutes from "./ventas.js";

const router = Router();

router.get("/ping", (req, res) => res.json({ mensaje: "El backend de la quesería está vivo" }));

router.use("/auth", authRoutes);
router.use("/usuarios", usuariosRoutes);
router.use("/productos", productosRoutes);
router.use("/compras", comprasRoutes);
router.use("/categorias", categoriasRoutes);
router.use("/imagenes", imagenesRoutes);
router.use("/ventas", ventasRoutes);
router.use("/cierres", cierresRoutes);
router.use("/reportes", reportesRoutes);
router.use("/solicitudes", solicitudesRoutes);
router.use("/notificaciones", notificacionesRoutes);

export default router;