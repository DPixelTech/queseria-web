import { Router } from "express";
import {
  listarNotificaciones,
  marcarNotificacionLeida,
  marcarTodasLeidas,
} from "../controllers/notificacionesController.js";
import { verificarToken } from "../middlewares/auth.js";
import { validarId } from "../middlewares/validarId.js";

const router = Router();

router.use(verificarToken);

router.get("/", listarNotificaciones);
router.patch("/leer-todas", marcarTodasLeidas);
router.patch("/:id/leer", validarId, marcarNotificacionLeida);

export default router;
