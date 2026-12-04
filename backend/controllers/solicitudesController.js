import { ROL } from "../config/roles.js";
import SolicitudProducto, { ESTADOS_SOLICITUD } from "../models/SolicitudProducto.js";
import {
  aprobarSolicitudProducto,
  crearSolicitudProducto,
  rechazarSolicitudProducto,
} from "../services/solicitudService.js";
import { ErrorHttp } from "../utils/errores.js";

// GET /api/solicitudes?estado=pendiente|aprobada|rechazada
export async function listarSolicitudes(req, res) {
  const filtro = {};
  const { estado } = req.query;
  if (typeof estado === "string" && estado.trim()) {
    if (!ESTADOS_SOLICITUD.includes(estado.trim())) {
      throw new ErrorHttp(400, "Estado de solicitud no válido");
    }
    filtro.estado = estado.trim();
  }
  if (req.usuario.rol !== ROL.ADMIN) {
    filtro.solicitadoPor = req.usuario.id;
  }

  res.json(await SolicitudProducto.find(filtro).sort({ createdAt: -1 }).limit(100));
}

// POST /api/solicitudes
export async function crearSolicitud(req, res) {
  const solicitud = await crearSolicitudProducto({ datos: req.body, usuario: req.usuario });
  res.status(201).json(solicitud);
}

// POST /api/solicitudes/:id/aprobar (solo admin)
export async function aprobarSolicitud(req, res) {
  const solicitud = await aprobarSolicitudProducto({ solicitudId: req.params.id, admin: req.usuario });
  res.json(solicitud);
}

// POST /api/solicitudes/:id/rechazar (solo admin)
export async function rechazarSolicitud(req, res) {
  const solicitud = await rechazarSolicitudProducto({
    solicitudId: req.params.id,
    motivo: req.body.motivo,
    admin: req.usuario,
  });
  res.json(solicitud);
}
