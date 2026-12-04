import { borrarImagen, hashBuffer, subirComprobante } from "../config/cloudinary.js";
import { ROL } from "../config/roles.js";
import { FORMATOS_COMPROBANTE, exigirArchivoValido } from "../middlewares/subida.js";
import Venta from "../models/venta.js";
import { registrarVenta } from "../services/ventaService.js";
import { ErrorHttp } from "../utils/errores.js";
import { rangoDelDia, rangoDelMes, validarMes } from "../utils/fechas.js";


// POST /api/ventas { items: [{ producto, cantidad }], recibido, metodoPago?, idempotencyKey? } -> la venta guardada
export async function crearVenta(req, res) {
  const venta = await registrarVenta({
    items: req.body.items,
    recibido: req.body.recibido,
    metodoPago: req.body.metodoPago,
    referenciaPago: req.body.referenciaPago,
    idempotencyKey: req.body.idempotencyKey ?? req.headers["idempotency-key"],
    usuario: req.usuario,
  });
  res.status(201).json(venta);
}

// GET /api/ventas?mes=AAAA-MM | ?fecha=AAAA-MM-DD   (sin filtros: las 50 más recientes)
// Administrador y jefe ven todas; el empleado solo las que él registró.
export async function listarVentas(req, res) {
  const { mes, fecha } = req.query;
  const filtro = {};
  let limite = 0;

  if (fecha) {
    const { desde, hasta } = rangoDelDia(fecha);
    filtro.createdAt = { $gte: desde, $lt: hasta };
  } else if (mes) {
    const { desde, hasta } = rangoDelMes(validarMes(mes));
    filtro.createdAt = { $gte: desde, $lt: hasta };
  } else {
    limite = Math.min(Math.max(Number(req.query.limite) || 50, 1), 200);
  }
  if (req.usuario.rol === ROL.EMPLEADO) filtro.usuario = req.usuario.id;

  res.json(await Venta.find(filtro).sort({ createdAt: -1 }).limit(limite));
}

// GET /api/ventas/:id
export async function obtenerVenta(req, res) {
  const venta = await Venta.findById(req.params.id);
  const esAjena = venta && req.usuario.rol === ROL.EMPLEADO && String(venta.usuario) !== req.usuario.id;
  if (!venta || esAjena) throw new ErrorHttp(404, "No se encontró la venta");
  res.json(venta);
}

// POST /api/ventas/:id/comprobante (voucher de SINPE/tarjeta para la venta, diferenciado de compra)
export async function adjuntarComprobanteVenta(req, res) {
  const venta = await Venta.findById(req.params.id);
  const esAjena = venta && req.usuario.rol === ROL.EMPLEADO && String(venta.usuario) !== req.usuario.id;
  if (!venta || esAjena) throw new ErrorHttp(404, "No se encontró la venta");

  const tipoReal = exigirArchivoValido(req.file, FORMATOS_COMPROBANTE);
  const sha256 = hashBuffer(req.file.buffer);
  const duplicado = await Venta.exists({ "comprobante.sha256": sha256, _id: { $ne: venta._id } });
  if (duplicado) throw new ErrorHttp(409, "Este comprobante ya fue adjuntado a otra venta");

  let subido;
  try {
    subido = await subirComprobante(req.file, "ventas", tipoReal);
  } catch (error) {
    console.error("Cloudinary (comprobante venta):", error.message);
    throw new ErrorHttp(502, "No se pudo subir el comprobante de la venta");
  }

  const anterior = venta.comprobante;
  venta.comprobante = { ...subido, tipoDocumento: "venta", subidoPor: req.usuario.nombre };
  await venta.save();

  if (anterior?.publicId && anterior.publicId !== subido.publicId) {
    await borrarImagen(anterior.publicId, anterior.formato === "pdf" ? "raw" : "image");
  }

  res.json(venta);
}
