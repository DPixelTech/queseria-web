import { Router } from "express";
import { ROL } from "../config/roles.js";
import {
  aprobarSolicitud,
  crearSolicitud,
  listarSolicitudes,
  rechazarSolicitud,
} from "../controllers/solicitudesController.js";
import { verificarRol, verificarToken } from "../middlewares/auth.js";
import { validarId } from "../middlewares/validarId.js";

const router = Router();
const soloAdmin = verificarRol(ROL.ADMIN);

router.use(verificarToken);

router.get("/", listarSolicitudes);
router.post("/", crearSolicitud);
router.post("/:id/aprobar", soloAdmin, validarId, aprobarSolicitud);
router.post("/:id/rechazar", soloAdmin, validarId, rechazarSolicitud);

export default router;
