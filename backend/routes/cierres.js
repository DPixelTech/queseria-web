import { Router } from "express";
import { ROL } from "../config/roles.js";
import {
  abrirCajaTurno,
  enviarCierre,
  listarCierres,
  revisarCierre,
  verCajaAbierta,
} from "../controllers/cierresController.js";
import { verificarRol, verificarToken } from "../middlewares/auth.js";
import { validarId } from "../middlewares/validarId.js";

const router = Router();
const soloAdmin = verificarRol(ROL.ADMIN);

router.use(verificarToken);

router.get("/abierta", verCajaAbierta);
router.post("/abrir", abrirCajaTurno);
router.get("/", listarCierres);
router.post("/:id/enviar", validarId, enviarCierre);
router.post("/:id/revisar", soloAdmin, validarId, revisarCierre);

export default router;
