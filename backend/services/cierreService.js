import { ROL } from "../config/roles.js";
import CierreCaja from "../models/CierreCaja.js";
import { siguienteNumero } from "../models/Contador.js";
import Notificacion from "../models/Notificacion.js";
import Venta from "../models/venta.js";
import { ErrorHttp } from "../utils/errores.js";
import { leerNumero, redondear } from "../utils/numeros.js";

export async function calcularResumenVentasTurno(usuarioId, desde, hasta = new Date()) {
  const ventas = await Venta.find({
    usuario: usuarioId,
    createdAt: { $gte: desde, $lte: hasta },
  }).lean();

  let ventasTotal = 0;
  let ventasEfectivo = 0;
  let ventasSinpe = 0;
  let ventasTarjeta = 0;

  for (const v of ventas) {
    const total = Number(v.total) || 0;
    ventasTotal += total;
    if (v.metodoPago === "sinpe") ventasSinpe += total;
    else if (v.metodoPago === "tarjeta") ventasTarjeta += total;
    else ventasEfectivo += total;
  }

  return {
    cantidadVentas: ventas.length,
    ventasTotal: redondear(ventasTotal),
    ventasEfectivo: redondear(ventasEfectivo),
    ventasSinpe: redondear(ventasSinpe),
    ventasTarjeta: redondear(ventasTarjeta),
  };
}

export async function abrirCaja({ montoInicial, observaciones = "", usuario }) {
  const existente = await CierreCaja.findOne({ usuario: usuario.id, estado: "abierta" });
  if (existente) {
    throw new ErrorHttp(409, "Ya tienes una caja abierta. Ciérrala antes de abrir una nueva");
  }

  const monto = leerNumero(montoInicial);
  if (!Number.isFinite(monto) || monto < 0) {
    throw new ErrorHttp(400, "El monto inicial debe ser 0 o mayor");
  }

  return CierreCaja.create({
    numero: await siguienteNumero("cierre"),
    usuario: usuario.id,
    usuarioNombre: usuario.nombre,
    estado: "abierta",
    fechaApertura: new Date(),
    montoInicial: redondear(monto),
    observaciones: String(observaciones ?? "").trim().slice(0, 400),
  });
}

export async function obtenerCajaAbierta(usuario) {
  const caja = await CierreCaja.findOne({ usuario: usuario.id, estado: "abierta" }).lean();
  if (!caja) return null;

  const resumen = await calcularResumenVentasTurno(usuario.id, caja.fechaApertura, new Date());
  return { ...caja, ...resumen };
}

export async function cerrarYEnviarCaja({
  cierreId,
  entradasEfectivo = 0,
  salidasEfectivo = 0,
  gastosAutorizados = 0,
  efectivoContado,
  observaciones = "",
  usuario,
}) {
  const caja = await CierreCaja.findOne({ _id: cierreId, usuario: usuario.id });
  if (!caja) throw new ErrorHttp(404, "No se encontró la caja indicada");
  if (caja.estado !== "abierta") {
    throw new ErrorHttp(409, "Este cierre ya fue enviado y no puede modificarse");
  }

  const entradas = leerNumero(entradasEfectivo === "" ? 0 : entradasEfectivo);
  const salidas = leerNumero(salidasEfectivo === "" ? 0 : salidasEfectivo);
  const gastos = leerNumero(gastosAutorizados === "" ? 0 : gastosAutorizados);
  const contado = leerNumero(efectivoContado);

  for (const [val, nombre] of [
    [entradas, "Las entradas de efectivo"],
    [salidas, "Las salidas de efectivo"],
    [gastos, "Los gastos autorizados"],
    [contado, "El efectivo contado"],
  ]) {
    if (!Number.isFinite(val) || val < 0) {
      throw new ErrorHttp(400, `${nombre} deben ser 0 o mayores`);
    }
  }

  const fechaCierre = new Date();
  const resumen = await calcularResumenVentasTurno(usuario.id, caja.fechaApertura, fechaCierre);

  const efectivoEsperado = redondear(
    caja.montoInicial + resumen.ventasEfectivo + entradas - salidas - gastos
  );
  const diferencia = redondear(contado - efectivoEsperado);

  const actualizado = await CierreCaja.findOneAndUpdate(
    { _id: cierreId, usuario: usuario.id, estado: "abierta" },
    {
      $set: {
        estado: "enviado",
        fechaCierre,
        ...resumen,
        entradasEfectivo: redondear(entradas),
        salidasEfectivo: redondear(salidas),
        gastosAutorizados: redondear(gastos),
        efectivoEsperado,
        efectivoContado: redondear(contado),
        diferencia,
        observaciones: String(observaciones ?? "").trim().slice(0, 400),
      },
    },
    { returnDocument: "after" }
  );

  if (!actualizado) {
    throw new ErrorHttp(409, "Este cierre ya fue enviado y no puede modificarse");
  }

  await Notificacion.create({
    destinatarioRol: ROL.ADMIN,
    tipo: "cierre_caja",
    titulo: `Cierre de caja #${actualizado.numero} — ${usuario.nombre}`,
    mensaje: `Ventas: ₡${resumen.ventasTotal} (Efec: ₡${resumen.ventasEfectivo}, SINPE: ₡${resumen.ventasSinpe}, Tarj: ₡${resumen.ventasTarjeta}). Esperado: ₡${efectivoEsperado} · Contado: ₡${redondear(contado)} · Diferencia: ₡${diferencia}.`,
    referenciaId: actualizado._id,
    referenciaModelo: "CierreCaja",
    metadata: {
      empleado: usuario.nombre,
      fecha: fechaCierre,
      ventasTotal: resumen.ventasTotal,
      efectivoEsperado,
      efectivoContado: redondear(contado),
      diferencia,
      estado: "enviado",
    },
  });

  return actualizado;
}

export async function revisarCierreCaja({ cierreId, decision, observacionAdmin = "", admin }) {
  if (!["aprobado", "observado"].includes(decision)) {
    throw new ErrorHttp(400, "La decisión debe ser 'aprobado' u 'observado'");
  }
  const obs = String(observacionAdmin ?? "").trim().slice(0, 400);
  if (decision === "observado" && obs.length < 3) {
    throw new ErrorHttp(400, "Indica una observación (mínimo 3 caracteres) al marcar el cierre como observado");
  }

  const actualizado = await CierreCaja.findOneAndUpdate(
    { _id: cierreId, estado: { $in: ["enviado", "observado"] } },
    {
      $set: {
        estado: decision,
        revisadoPor: admin.id,
        revisadoPorNombre: admin.nombre,
        revisadoEn: new Date(),
        observacionAdmin: obs,
      },
    },
    { returnDocument: "after" }
  );

  if (!actualizado) {
    const existe = await CierreCaja.findById(cierreId);
    if (!existe) throw new ErrorHttp(404, "No se encontró el cierre de caja");
    throw new ErrorHttp(409, `No se puede revisar un cierre en estado "${existe.estado}"`);
  }

  await Notificacion.updateMany(
    { referenciaId: actualizado._id, tipo: "cierre_caja" },
    { $set: { leida: true, leidaEn: new Date(), "metadata.estado": decision } }
  );

  await Notificacion.create({
    destinatario: actualizado.usuario,
    tipo: "cierre_revisado",
    titulo: `Cierre #${actualizado.numero} ${decision}`,
    mensaje: `${admin.nombre} marcó tu cierre #${actualizado.numero} como ${decision}${obs ? `: ${obs}` : "."}`,
    referenciaId: actualizado._id,
    referenciaModelo: "CierreCaja",
    metadata: { estado: decision, revisor: admin.nombre },
  });

  return actualizado;
}
