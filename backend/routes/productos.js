import { Router } from "express";
import {
  ajustarStock, conciliarStock, crearProducto, editarProducto, eliminarProducto,
  listarMovimientos, listarProductos, listarTodosMovimientos, obtenerProducto,
} from "../controllers/productosController.js";
import { ROL } from "../config/roles.js";
import { verificarRol, verificarToken } from "../middlewares/auth.js";
import { validarId } from "../middlewares/validarId.js";

const router = Router();
const soloAdmin = verificarRol(ROL.ADMIN);
const adminOJefe = verificarRol(ROL.ADMIN, ROL.JEFE);

router.use(verificarToken);

router.get("/movimientos/historial", adminOJefe, listarTodosMovimientos);
router.get("/", listarProductos);                                         // todos los roles
router.get("/:id", validarId, obtenerProducto);
router.post("/", soloAdmin, crearProducto);
router.put("/:id", soloAdmin, validarId, editarProducto);
router.delete("/:id", soloAdmin, validarId, eliminarProducto);

router.post("/:id/stock", validarId, ajustarStock);                        // los 3 roles pueden registrar entradas/mermas/ajustes con trazabilidad
router.post("/:id/conciliar", adminOJefe, validarId, conciliarStock);     // conciliación físico-digital
router.get("/:id/movimientos", validarId, listarMovimientos);             // historial por producto

export default router;