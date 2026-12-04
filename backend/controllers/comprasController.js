import { borrarImagen, hashBuffer, subirComprobante } from "../config/cloudinary.js";
import Compra from "../models/Compra.js";
import { FORMATOS_COMPROBANTE, exigirArchivoValido } from "../middlewares/subida.js";
import { registrarCompra } from "../services/compraService.js";
import { ErrorHttp } from "../utils/errores.js";
import { rangoDelDia, rangoDelMes, validarMes } from "../utils/fechas.js";

function parsearItems(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      throw new ErrorHttp(400, "El formato de los productos de la compra no es válido");
    }
  }
  return raw;
}

// GET /api/compras?buscar=&mes=AAAA-MM|fecha=AAAA-MM-DD
export async function listarCompras(req, res) {
  const { buscar, mes, fecha } = req.query;
  const filtro = {};
  let limite = 0;

  if (typeof fecha === "string" && fecha.trim()) {
    const { desde, hasta } = rangoDelDia(fecha.trim());
    filtro.fechaCompra = { $gte: desde, $lt: hasta };
  } else if (typeof mes === "string" && mes.trim()) {
    const { desde, hasta } = rangoDelMes(validarMes(mes.trim()));
    filtro.fechaCompra = { $gte: desde, $lt: hasta };
  } else {
    limite = Math.min(Math.max(Number(req.query.limite) || 50, 1), 200);
  }

  if (typeof buscar === "string" && buscar.trim()) {
    const limpio = buscar.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = { $regex: limpio, $options: "i" };
    filtro.$or = [{ proveedor: regex }, { numeroFactura: regex }];
  }

  res.json(await Compra.find(filtro).sort({ fechaCompra: -1, createdAt: -1 }).limit(limite));
}

// GET /api/compras/:id
export async function obtenerCompra(req, res) {
  const compra = await Compra.findById(req.params.id);
  if (!compra) throw new ErrorHttp(404, "No se encontró la compra");
  res.json(compra);
}

// POST /api/compras
export async function crearCompra(req, res) {
  let comprobante = null;
  let subido = null;

  if (req.file) {
    const tipoReal = exigirArchivoValido(req.file, FORMATOS_COMPROBANTE);
    const sha256 = hashBuffer(req.file.buffer);
    if (await Compra.exists({ "comprobante.sha256": sha256 })) {
      throw new ErrorHttp(409, "Este comprobante ya fue adjuntado a otra compra");
    }
    try {
      subido = await subirComprobante(req.file, "compras", tipoReal);
      comprobante = { ...subido, tipoDocumento: "compra", subidoPor: req.usuario.nombre };
    } catch (error) {
      console.error("Cloudinary (compra):", error.message);
      throw new ErrorHttp(502, "No se pudo subir el comprobante. Revisa la configuración de Cloudinary");
    }
  }

  try {
    const compra = await registrarCompra({
      proveedor: req.body.proveedor,
      numeroFactura: req.body.numeroFactura,
      fechaCompra: req.body.fechaCompra,
      metodoPago: req.body.metodoPago,
      items: parsearItems(req.body.items),
      notas: req.body.notas,
      comprobante,
      idempotencyKey: req.body.idempotencyKey ?? req.headers["idempotency-key"],
      usuario: req.usuario,
    });
    res.status(201).json(compra);
  } catch (error) {
    if (subido?.publicId) {
      await borrarImagen(subido.publicId, subido.formato === "pdf" ? "raw" : "image");
    }
    throw error;
  }
}

// POST /api/compras/:id/comprobante
export async function adjuntarComprobanteCompra(req, res) {
  const compra = await Compra.findById(req.params.id);
  if (!compra) throw new ErrorHttp(404, "No se encontró la compra");

  const tipoReal = exigirArchivoValido(req.file, FORMATOS_COMPROBANTE);
  const sha256 = hashBuffer(req.file.buffer);
  const duplicado = await Compra.exists({ "comprobante.sha256": sha256, _id: { $ne: compra._id } });
  if (duplicado) throw new ErrorHttp(409, "Este comprobante ya fue adjuntado a otra compra");

  let subido;
  try {
    subido = await subirComprobante(req.file, "compras", tipoReal);
  } catch (error) {
    console.error("Cloudinary (comprobante compra):", error.message);
    throw new ErrorHttp(502, "No se pudo subir el comprobante");
  }

  const anterior = compra.comprobante;
  compra.comprobante = { ...subido, tipoDocumento: "compra", subidoPor: req.usuario.nombre };
  await compra.save();

  if (anterior?.publicId && anterior.publicId !== subido.publicId) {
    await borrarImagen(anterior.publicId, anterior.formato === "pdf" ? "raw" : "image");
  }

  res.json(compra);
}
