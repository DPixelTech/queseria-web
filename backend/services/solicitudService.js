import { DECIMALES_STOCK, LISTA_UNIDADES } from "../config/constantes.js";
import { ROL } from "../config/roles.js";
import Notificacion from "../models/Notificacion.js";
import Producto from "../models/Producto.js";
import SolicitudProducto from "../models/SolicitudProducto.js";
import { resolverCategoria } from "./categoriaService.js";
import { registrarMovimiento } from "./stockService.js";
import { ErrorHttp } from "../utils/errores.js";
import { leerNumero, redondear } from "../utils/numeros.js";
import { claveDeTexto } from "../utils/texto.js";
import { generarSkuUnico } from "../utils/sku.js";
import { exigirCantidadAdmitida } from "../utils/unidades.js";

export async function crearSolicitudProducto({ datos, usuario }) {
  const nombre = String(datos?.nombre ?? "").trim();
  if (!nombre || nombre.length > 120) {
    throw new ErrorHttp(400, "El nombre del producto es obligatorio (máximo 120 caracteres)");
  }

  const codigo = String(datos?.codigo ?? "").trim().toUpperCase();
  if (codigo.length > 40) throw new ErrorHttp(400, "El código admite máximo 40 caracteres");

  const unidad = String(datos?.unidad ?? "unidades").trim();
  if (!LISTA_UNIDADES.includes(unidad)) {
    throw new ErrorHttp(400, `La unidad no es válida. Usa: ${LISTA_UNIDADES.join(", ")}`);
  }

  const cantidad = datos?.cantidad === undefined || datos?.cantidad === "" ? 0 : redondear(leerNumero(datos.cantidad), DECIMALES_STOCK);
  if (!Number.isFinite(cantidad) || cantidad < 0) {
    throw new ErrorHttp(400, "La cantidad debe ser 0 o mayor");
  }
  if (cantidad > 0) exigirCantidadAdmitida(unidad, cantidad, nombre);

  const precioVenta = leerNumero(datos?.precioVenta ?? datos?.precio);
  if (!Number.isFinite(precioVenta) || precioVenta < 0) {
    throw new ErrorHttp(400, "El precio es obligatorio y debe ser 0 o mayor");
  }

  const precioCompra = datos?.precioCompra === undefined || datos?.precioCompra === "" ? 0 : leerNumero(datos.precioCompra);
  if (!Number.isFinite(precioCompra) || precioCompra < 0) {
    throw new ErrorHttp(400, "El costo debe ser 0 o mayor");
  }

  const descripcion = String(datos?.descripcion ?? "").trim().slice(0, 500);
  const presentacion = String(datos?.presentacion ?? "").trim().slice(0, 60);
  const categoria = (await resolverCategoria(datos?.categoria)) || "Sin categoria";
  const nombreClave = claveDeTexto(nombre);

  // Evitar duplicados contra catálogo activo o solicitudes pendientes
  if (codigo && (await Producto.exists({ codigo, activo: true }))) {
    throw new ErrorHttp(409, `Ya existe un producto activo con el código ${codigo}`);
  }

  const filtroPendiente = {
    estado: "pendiente",
    $or: [{ nombreClave }, ...(codigo ? [{ codigo }] : [])],
  };
  if (await SolicitudProducto.exists(filtroPendiente)) {
    throw new ErrorHttp(409, "Ya existe una solicitud pendiente para ese producto o código");
  }

  const fechaSolicitud = new Date();
  const solicitud = await SolicitudProducto.create({
    nombre,
    nombreClave,
    codigo,
    categoria,
    presentacion,
    unidad,
    cantidad,
    precioVenta,
    precioCompra,
    descripcion,
    fechaSolicitud,
    estado: "pendiente",
    solicitadoPor: usuario.id,
    solicitadoPorNombre: usuario.nombre,
  });

  await Notificacion.create({
    destinatarioRol: ROL.ADMIN,
    tipo: "solicitud_producto",
    titulo: `Nueva solicitud de producto: ${nombre}`,
    mensaje: `${usuario.nombre} solicitó agregar "${nombre}" (${cantidad} ${unidad} · ₡${Math.round(precioVenta)}).`,
    referenciaId: solicitud._id,
    referenciaModelo: "SolicitudProducto",
    metadata: {
      solicitante: usuario.nombre,
      producto: nombre,
      codigo,
      cantidad,
      unidad,
      precioVenta,
      estado: "pendiente",
      fecha: fechaSolicitud,
    },
  });

  return solicitud;
}

export async function aprobarSolicitudProducto({ solicitudId, admin }) {
  const solicitud = await SolicitudProducto.findOneAndUpdate(
    { _id: solicitudId, estado: "pendiente" },
    {
      $set: {
        estado: "aprobada",
        revisadoPor: admin.id,
        revisadoPorNombre: admin.nombre,
        revisadoEn: new Date(),
      },
    },
    { returnDocument: "after" }
  );

  if (!solicitud) {
    const existe = await SolicitudProducto.findById(solicitudId);
    if (!existe) throw new ErrorHttp(404, "Solicitud no encontrada");
    throw new ErrorHttp(409, `La solicitud ya fue ${existe.estado}`);
  }

  try {
    let codigoFinal = solicitud.codigo;
    if (codigoFinal) {
      if (await Producto.exists({ codigo: codigoFinal, activo: true })) {
        throw new ErrorHttp(409, `Ya existe un producto activo con el código ${codigoFinal}`);
      }
    } else {
      codigoFinal = await generarSkuUnico(solicitud.categoria);
    }

    let producto = await Producto.create({
      nombre: solicitud.nombre,
      descripcion: solicitud.descripcion,
      codigo: codigoFinal,
      categoria: solicitud.categoria,
      presentacion: solicitud.presentacion || "",
      unidad: solicitud.unidad,
      precioCompra: solicitud.precioCompra,
      precioVenta: solicitud.precioVenta,
      aplicaIva: false,
      stock: 0,
      creadoPor: `${admin.nombre} (solicitud de ${solicitud.solicitadoPorNombre})`,
      actualizadoPor: admin.nombre,
    });

    if (solicitud.cantidad > 0) {
      producto = await registrarMovimiento({
        productoId: producto._id,
        delta: solicitud.cantidad,
        tipo: "entrada",
        nota: `Stock inicial aprobado (solicitud de ${solicitud.solicitadoPorNombre})`,
        usuario: admin,
      });
    }

    solicitud.productoCreado = producto._id;
    await solicitud.save();
  } catch (error) {
    await SolicitudProducto.updateOne(
      { _id: solicitud._id },
      { $set: { estado: "pendiente", revisadoPor: null, revisadoPorNombre: "", revisadoEn: null } }
    );
    throw error;
  }

  await Notificacion.updateMany(
    { referenciaId: solicitud._id, tipo: "solicitud_producto" },
    { $set: { leida: true, leidaEn: new Date(), "metadata.estado": "aprobada" } }
  );

  await Notificacion.create({
    destinatario: solicitud.solicitadoPor,
    tipo: "solicitud_resuelta",
    titulo: `Solicitud aprobada: ${solicitud.nombre}`,
    mensaje: `${admin.nombre} aprobó tu solicitud para agregar "${solicitud.nombre}" al inventario.`,
    referenciaId: solicitud._id,
    referenciaModelo: "SolicitudProducto",
    metadata: { estado: "aprobada", revisor: admin.nombre, producto: solicitud.nombre },
  });

  return solicitud;
}

export async function rechazarSolicitudProducto({ solicitudId, motivo = "", admin }) {
  const motivoLimpio = String(motivo ?? "").trim().slice(0, 250);
  const solicitud = await SolicitudProducto.findOneAndUpdate(
    { _id: solicitudId, estado: "pendiente" },
    {
      $set: {
        estado: "rechazada",
        revisadoPor: admin.id,
        revisadoPorNombre: admin.nombre,
        revisadoEn: new Date(),
        motivoRechazo: motivoLimpio,
      },
    },
    { returnDocument: "after" }
  );

  if (!solicitud) {
    const existe = await SolicitudProducto.findById(solicitudId);
    if (!existe) throw new ErrorHttp(404, "Solicitud no encontrada");
    throw new ErrorHttp(409, `La solicitud ya fue ${existe.estado}`);
  }

  await Notificacion.updateMany(
    { referenciaId: solicitud._id, tipo: "solicitud_producto" },
    { $set: { leida: true, leidaEn: new Date(), "metadata.estado": "rechazada" } }
  );

  await Notificacion.create({
    destinatario: solicitud.solicitadoPor,
    tipo: "solicitud_resuelta",
    titulo: `Solicitud rechazada: ${solicitud.nombre}`,
    mensaje: `${admin.nombre} rechazó la solicitud de "${solicitud.nombre}"${motivoLimpio ? `: ${motivoLimpio}` : "."}`,
    referenciaId: solicitud._id,
    referenciaModelo: "SolicitudProducto",
    metadata: { estado: "rechazada", revisor: admin.nombre, producto: solicitud.nombre, motivo: motivoLimpio },
  });

  return solicitud;
}
