import { Router } from "express";
import { ROL } from "../config/roles.js";
import {
  adjuntarComprobanteCompra, crearCompra, listarCompras, obtenerCompra,
} from "../controllers/comprasController.js";
import { verificarRol, verificarToken } from "../middlewares/auth.js";
import { limitarSubidas } from "../middlewares/limitadores.js";
import { recibirComprobante } from "../middlewares/subida.js";
import { validarId } from "../middlewares/validarId.js";

const router = Router();
const adminOJefe = verificarRol(ROL.ADMIN, ROL.JEFE);

const comprobanteOpcional = (req, res, next) => {
  if (req.is("multipart/form-data")) return recibirComprobante(req, res, next);
  return next();
};

router.use(verificarToken, adminOJefe);

router.get("/", listarCompras);
router.get("/:id", validarId, obtenerCompra);
router.post("/", limitarSubidas, comprobanteOpcional, crearCompra);
router.post("/:id/comprobante", validarId, limitarSubidas, recibirComprobante, adjuntarComprobanteCompra);

export default router;
