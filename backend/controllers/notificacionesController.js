import { ROL } from "../config/roles.js";
import Notificacion from "../models/Notificacion.js";
import { ErrorHttp } from "../utils/errores.js";

function filtroUsuario(usuario) {
  if (usuario.rol === ROL.ADMIN) {
    return { $or: [{ destinatarioRol: ROL.ADMIN }, { destinatario: usuario.id }] };
  }
  return { destinatario: usuario.id };
}

// GET /api/notificaciones
export async function listarNotificaciones(req, res) {
  const filtro = filtroUsuario(req.usuario);
  const [notificaciones, noLeidas] = await Promise.all([
    Notificacion.find(filtro).sort({ createdAt: -1 }).limit(30),
    Notificacion.countDocuments({ ...filtro, leida: false }),
  ]);
  res.json({ notificaciones, noLeidas });
}

// PATCH /api/notificaciones/:id/leer
export async function marcarNotificacionLeida(req, res) {
  const notif = await Notificacion.findOneAndUpdate(
    { _id: req.params.id, ...filtroUsuario(req.usuario) },
    { $set: { leida: true, leidaEn: new Date() } },
    { returnDocument: "after" }
  );
  if (!notif) throw new ErrorHttp(404, "Notificación no encontrada");
  res.json(notif);
}

// PATCH /api/notificaciones/leer-todas
export async function marcarTodasLeidas(req, res) {
  await Notificacion.updateMany(
    { ...filtroUsuario(req.usuario), leida: false },
    { $set: { leida: true, leidaEn: new Date() } }
  );
  res.json({ mensaje: "Notificaciones marcadas como leídas" });
}
