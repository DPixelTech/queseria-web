import mongoose from "mongoose";
import { DECIMALES_STOCK, MAX_LINEAS_VENTA } from "../config/constantes.js";
import Compra from "../models/Compra.js";
import { siguienteNumero } from "../models/Contador.js";
import MovimientoStock from "../models/MovimientoStock.js";
import Producto from "../models/Producto.js";
import { ErrorHttp } from "../utils/errores.js";
import { exigirCantidadAdmitida, leerNumero, redondear } from "../utils/numeros.js";
import { modificarStock, revertirStock } from "./stockService.js";

const METODOS_COMPRA = ["efectivo", "sinpe", "tarjeta", "transferencia"];

function agruparLineasCompra(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ErrorHttp(400, "Agrega al menos un producto a la compra");
  }
  if (items.length > MAX_LINEAS_VENTA) {
    throw new ErrorHttp(400, `Una compra admite como máximo ${MAX_LINEAS_VENTA} líneas`);
  }

  const mapa = new Map();
  for (const item of items) {
    const id = String(item?.producto ?? "");
    const cantidad = redondear(leerNumero(item?.cantidad), DECIMALES_STOCK);
    const costoUnitario = leerNumero(item?.costoUnitario);
    if (!mongoose.isValidObjectId(id)) throw new ErrorHttp(400, "Hay un producto con identificador inválido");
    if (!Number.isFinite(cantidad) || cantidad <= 0) throw new ErrorHttp(400, "Todas las cantidades deben ser mayores que cero");
    if (!Number.isFinite(costoUnitario) || costoUnitario < 0) throw new ErrorHttp(400, "El costo unitario debe ser 0 o mayor");

    const previo = mapa.get(id);
    if (previo) {
      mapa.set(id, {
        cantidad: redondear(previo.cantidad + cantidad, DECIMALES_STOCK),
        costoUnitario: redondear(costoUnitario, 2),
      });
    } else {
      mapa.set(id, { cantidad, costoUnitario: redondear(costoUnitario, 2) });
    }
  }
  return mapa;
}

export async function registrarCompra({
  proveedor,
  numeroFactura = "",
  fechaCompra,
  metodoPago = "efectivo",
  items,
  notas = "",
  comprobante = null,
  idempotencyKey,
  usuario,
}) {
  const prov = String(proveedor ?? "").trim();
  if (!prov || prov.length > 120) {
    throw new ErrorHttp(400, "El nombre del proveedor es obligatorio (máximo 120 caracteres)");
  }

  const metodo = typeof metodoPago === "string" ? metodoPago.trim().toLowerCase() : "";
  if (!METODOS_COMPRA.includes(metodo)) {
    throw new ErrorHttp(400, `Método de pago no válido. Usa: ${METODOS_COMPRA.join(", ")}`);
  }

  let fecha = new Date();
  if (fechaCompra !== undefined && fechaCompra !== null && String(fechaCompra).trim() !== "") {
    fecha = new Date(fechaCompra);
    if (Number.isNaN(fecha.getTime())) throw new ErrorHttp(400, "La fecha de compra no es válida");
  }

  let claveIdempotencia;
  if (idempotencyKey !== undefined && idempotencyKey !== null && String(idempotencyKey).trim() !== "") {
    claveIdempotencia = String(idempotencyKey).trim();
    if (claveIdempotencia.length > 100) throw new ErrorHttp(400, "La clave de idempotencia es demasiado larga");
    const existente = await Compra.findOne({ idempotencyKey: claveIdempotencia });
    if (existente) return existente;
  }

  if (comprobante?.sha256) {
    const duplicado = await Compra.exists({ "comprobante.sha256": comprobante.sha256 });
    if (duplicado) throw new ErrorHttp(409, "Este comprobante ya fue adjuntado a otra compra");
  }

  const lineasMap = agruparLineasCompra(items);
  const productos = await Producto.find({ _id: { $in: [...lineasMap.keys()] }, activo: true });
  if (productos.length !== lineasMap.size) {
    throw new ErrorHttp(404, "Uno o más productos no existen o fueron desactivados");
  }

  let sumaTotal = 0;
  const lineas = productos.map((producto) => {
    const { cantidad, costoUnitario } = lineasMap.get(String(producto._id));
    exigirCantidadAdmitida(producto.unidad, cantidad, producto.nombre);
    const subtotal = redondear(cantidad * costoUnitario, 2);
    sumaTotal += subtotal;
    return {
      producto: producto._id,
      nombre: producto.nombre,
      codigo: producto.codigo,
      unidad: producto.unidad,
      cantidad,
      costoUnitario,
      subtotal,
    };
  });

  const total = redondear(sumaTotal);
  const incrementados = [];
  const movimientos = [];
  let compra;

  try {
    for (const linea of lineas) {
      const actualizado = await modificarStock(linea.producto, linea.cantidad);
      if (!actualizado) throw new ErrorHttp(404, `No se pudo actualizar el stock de ${linea.nombre}`);
      incrementados.push(linea);
      movimientos.push({
        producto: linea.producto,
        nombreProducto: linea.nombre,
        unidad: linea.unidad,
        tipo: "compra",
        cantidad: linea.cantidad,
        stockAnterior: redondear(actualizado.stock - linea.cantidad, DECIMALES_STOCK),
        stockNuevo: actualizado.stock,
        nota: `Compra${numeroFactura ? ` #${String(numeroFactura).trim()}` : ""} (${prov})`.slice(0, 200),
        usuario: usuario.id,
        usuarioNombre: usuario.nombre,
      });
    }

    compra = await Compra.create({
      numero: await siguienteNumero("compra"),
      proveedor: prov,
      numeroFactura: String(numeroFactura ?? "").trim().slice(0, 60),
      fechaCompra: fecha,
      metodoPago: metodo,
      productos: lineas,
      total,
      notas: String(notas ?? "").trim().slice(0, 300),
      comprobante,
      ...(claveIdempotencia ? { idempotencyKey: claveIdempotencia } : {}),
      usuario: usuario.id,
      usuarioNombre: usuario.nombre,
    });

    await MovimientoStock.insertMany(movimientos.map((m) => ({ ...m, compra: compra._id })));
  } catch (error) {
    await Promise.all(incrementados.map((l) => revertirStock(l.producto, l.cantidad)));
    if (compra) {
      await Compra.deleteOne({ _id: compra._id });
      await MovimientoStock.deleteMany({ compra: compra._id });
    }
    throw error;
  }

  return compra;
}
