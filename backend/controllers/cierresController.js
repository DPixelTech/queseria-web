import { ROL } from "../config/roles.js";
import CierreCaja, { ESTADOS_CIERRE } from "../models/CierreCaja.js";
import {
  abrirCaja,
  cerrarYEnviarCaja,
  obtenerCajaAbierta,
  revisarCierreCaja,
} from "../services/cierreService.js";
import { ErrorHttp } from "../utils/errores.js";
import { rangoDelDia } from "../utils/fechas.js";

// GET /api/cierres/abierta
export async function verCajaAbierta(req, res) {
  res.json(await obtenerCajaAbierta(req.usuario));
}

// POST /api/cierres/abrir { montoInicial, observaciones? }
export async function abrirCajaTurno(req, res) {
  const caja = await abrirCaja({
    montoInicial: req.body.montoInicial,
    observaciones: req.body.observaciones,
    usuario: req.usuario,
  });
  res.status(201).json(caja);
}

// POST /api/cierres/:id/enviar
export async function enviarCierre(req, res) {
  const cierre = await cerrarYEnviarCaja({
    cierreId: req.params.id,
    entradasEfectivo: req.body.entradasEfectivo,
    salidasEfectivo: req.body.salidasEfectivo,
    gastosAutorizados: req.body.gastosAutorizados,
    efectivoContado: req.body.efectivoContado,
    observaciones: req.body.observaciones,
    usuario: req.usuario,
  });
  res.json(cierre);
}

// GET /api/cierres?estado=&fecha=&empleado=
// Empleado solo ve sus propios cierres; admin y jefe ven todos.
export async function listarCierres(req, res) {
  const { estado, fecha, empleado } = req.query;
  const filtro = {};

  if (typeof estado === "string" && estado.trim()) {
    if (!ESTADOS_CIERRE.includes(estado.trim())) {
      throw new ErrorHttp(400, "Estado de cierre no válido");
    }
    filtro.estado = estado.trim();
  }

  if (typeof fecha === "string" && fecha.trim()) {
    const { desde, hasta } = rangoDelDia(fecha.trim());
    filtro.fechaApertura = { $gte: desde, $lt: hasta };
  }

  if (req.usuario.rol === ROL.EMPLEADO) {
    filtro.usuario = req.usuario.id;
  } else if (typeof empleado === "string" && empleado.trim()) {
    const limpio = empleado.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filtro.usuarioNombre = { $regex: limpio, $options: "i" };
  }

  res.json(await CierreCaja.find(filtro).sort({ createdAt: -1 }).limit(100));
}

// POST /api/cierres/:id/revisar { decision: "aprobado" | "observado", observacionAdmin? } (solo admin)
export async function revisarCierre(req, res) {
  const cierre = await revisarCierreCaja({
    cierreId: req.params.id,
    decision: req.body.decision,
    observacionAdmin: req.body.observacionAdmin,
    admin: req.usuario,
  });
  res.json(cierre);
}
