import { Router } from "express";
import { adjuntarComprobanteVenta, crearVenta, listarVentas, obtenerVenta } from "../controllers/ventasController.js";
import { verificarToken } from "../middlewares/auth.js";
import { limitarSubidas } from "../middlewares/limitadores.js";
import { recibirComprobante } from "../middlewares/subida.js";
import { validarId } from "../middlewares/validarId.js";

const router = Router();

router.use(verificarToken);   // los tres roles pueden vender y consultar sus ventas

router.post("/", crearVenta);
router.get("/", listarVentas);
router.get("/:id", validarId, obtenerVenta);
router.post("/:id/comprobante", validarId, limitarSubidas, recibirComprobante, adjuntarComprobanteVenta);

export default router;

