import mongoose from "mongoose";
import { LISTA_UNIDADES } from "../config/constantes.js";
import { borrarImagen } from "../config/cloudinary.js";
import MovimientoStock from "../models/MovimientoStock.js";
import Producto from "../models/Producto.js";
import { resolverCategoria } from "../services/categoriaService.js";
import { registrarMovimiento } from "../services/stockService.js";
import { ErrorHttp } from "../utils/errores.js";
import { leerNumero, redondear } from "../utils/numeros.js";
import { exigirCantidadAdmitida } from "../utils/unidades.js";
import { seleccionar, validarNombreImagen } from "../utils/validaciones.js";
import { generarSkuUnico } from "../utils/sku.js";

// Campos que el cliente puede mandar.
// El stock solo cambia mediante movimientos (POST /:id/stock).
const CAMPOS_EDITABLES = [
  "nombre", "descripcion", "codigo", "categoria", "presentacion", "proveedor", "unidad",
  "precioCompra", "precioVenta", "aplicaIva", "stockMinimo", "fechaCompra", "diasVida", "imagen",
];

const escaparRegex = (texto) =>
  texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function validarDatos(datos, { parcial, actual = null }) {
  if (!parcial || datos.nombre !== undefined) {
    if (typeof datos.nombre !== "string" || !datos.nombre.trim() || datos.nombre.trim().length > 120) {
      throw new ErrorHttp(400, "El nombre es obligatorio (máximo 120 caracteres)");
    }
  }

  for (const [campo, max] of [["descripcion", 500], ["codigo", 40], ["categoria", 60], ["presentacion", 60], ["proveedor", 100]]) {
    if (datos[campo] === undefined) continue;
    if (typeof datos[campo] !== "string") throw new ErrorHttp(400, `El campo ${campo} debe ser un texto`);
    if (datos[campo].trim().length > max) throw new ErrorHttp(400, `El campo ${campo} admite máximo ${max} caracteres`);
  }

  if (datos.unidad !== undefined) {
    if (typeof datos.unidad !== "string") throw new ErrorHttp(400, "La unidad debe ser un texto");
    const unidad = datos.unidad.trim();
    if (!LISTA_UNIDADES.includes(unidad) && unidad !== actual?.unidad) {
      throw new ErrorHttp(400, `La unidad no es válida. Usa una de estas: ${LISTA_UNIDADES.join(", ")}`);
    }
    datos.unidad = unidad;
  }

  if (datos.aplicaIva !== undefined && typeof datos.aplicaIva !== "boolean") {
    throw new ErrorHttp(400, "El campo aplicaIva debe ser verdadero o falso");
  }

  if (datos.imagen !== undefined) {
    datos.imagen = validarNombreImagen(datos.imagen);
  }


  for (const campo of ["precioCompra", "precioVenta"]) {
    if (parcial && datos[campo] === undefined) continue;

    const valor = leerNumero(datos[campo]);

    if (!Number.isFinite(valor) || valor < 0) {
      throw new ErrorHttp(
        400,
        "El precio de compra y el de venta son obligatorios y deben ser 0 o más"
      );
    }

    datos[campo] = valor;
  }

  for (const [campo, etiqueta] of [["stockMinimo", "El stock mínimo"], ["diasVida", "Los días de vida"]]) {
    if (datos[campo] === undefined) continue;
    const valor = leerNumero(datos[campo]);
    if (!Number.isFinite(valor) || valor < 0) {
      throw new ErrorHttp(400, `${etiqueta} debe ser 0 o más`);
    }
    datos[campo] = valor;
  }

  if (datos.fechaCompra !== undefined) {
    if (datos.fechaCompra === null || datos.fechaCompra === "") {
      datos.fechaCompra = null;
    } else {
      const fecha = new Date(datos.fechaCompra);
      if (Number.isNaN(fecha.getTime())) {
        throw new ErrorHttp(400, "La fecha de compra no es válida");
      }
      datos.fechaCompra = fecha;
    }
  }
}

async function exigirCodigoLibre(codigo, idActual) {
  const limpio = String(codigo ?? "").trim().toUpperCase();

  if (!limpio) return;

  const filtro = { codigo: limpio, activo: true };

  if (idActual) filtro._id = { $ne: idActual };

  if (await Producto.exists(filtro)) {
    throw new ErrorHttp(
      409,
      `Ya existe un producto activo con el código ${limpio}`
    );
  }
}

async function buscarProducto(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new ErrorHttp(
      400,
      "El identificador del producto no es válido"
    );
  }

  const producto = await Producto.findOne({
    _id: id,
    activo: true,
  });

  if (!producto) {
    throw new ErrorHttp(404, "No existe ese producto");
  }

  return producto;
}

// GET /api/productos?buscar=&categoria=&bajoStock=true|false
export async function listarProductos(req, res) {
  const { buscar, categoria, bajoStock } = req.query;
  const filtro = { activo: true };

  if (typeof buscar === "string" && buscar.trim()) {
    const regex = { $regex: escaparRegex(buscar.trim()), $options: "i" };
    filtro.$or = [{ nombre: regex }, { codigo: regex }, { descripcion: regex }, { categoria: regex }];
  }
  if (typeof categoria === "string" && categoria.trim()) {
    filtro.categoria = { $regex: `^${escaparRegex(categoria.trim())}$`, $options: "i" };
  }
  if (bajoStock === "true") {
    filtro.$expr = { $lte: ["$stock", "$stockMinimo"] };
  } else if (bajoStock === "false") {
    filtro.$expr = { $gt: ["$stock", "$stockMinimo"] };
  }

  res.json(await Producto.find(filtro).sort({ nombre: 1 }));
}

// GET /api/productos/:id
export async function obtenerProducto(req, res) {
  res.json(await buscarProducto(req.params.id));
}

// POST /api/productos
export async function crearProducto(req, res) {
  const datos = seleccionar(req.body, CAMPOS_EDITABLES);

  validarDatos(datos, { parcial: false });
  datos.categoria = await resolverCategoria(datos.categoria);
  if (datos.codigo && datos.codigo.trim()) {
    datos.codigo = datos.codigo.trim().toUpperCase();
    await exigirCodigoLibre(datos.codigo);
  } else {
    datos.codigo = await generarSkuUnico(datos.categoria);
  }

  const producto = await Producto.create({
    ...datos,
    stock: 0,
    creadoPor: req.usuario.nombre,
    actualizadoPor: req.usuario.nombre,
  });

  res.status(201).json(producto);
}

// PUT /api/productos/:id
export async function editarProducto(req, res) {
  const producto = await buscarProducto(req.params.id);
  const datos = seleccionar(req.body, CAMPOS_EDITABLES);
  validarDatos(datos, { parcial: true, actual: producto });
  if (datos.categoria !== undefined) datos.categoria = await resolverCategoria(datos.categoria);
  if (datos.codigo !== undefined) await exigirCodigoLibre(datos.codigo, req.params.id);

   if (datos.unidad !== undefined && datos.unidad !== producto.unidad) {
    if (producto.stock > 0 || (await MovimientoStock.exists({ producto: producto._id }))) {
      throw new ErrorHttp(409, "No se puede cambiar la unidad de un producto con existencias o movimientos. Crea un producto nuevo con la otra unidad");
    }
  }



  const imagenAnterior = producto.imagen;
  const cambiaImagen = datos.imagen !== undefined && datos.imagen !== imagenAnterior;
  producto.set({ ...datos, actualizadoPor: req.usuario.nombre });
  await producto.save();

  if (cambiaImagen && imagenAnterior) await borrarImagen(imagenAnterior);
  res.json(producto);
}

// DELETE /api/productos/:id
// Se desactiva para conservar las ventas y los reportes históricos.
export async function eliminarProducto(req, res) {
  const producto = await buscarProducto(req.params.id);
  const imagen = producto.imagen;

  producto.activo = false;
  producto.imagen = "";
  producto.actualizadoPor = req.usuario.nombre;

  await producto.save();

  await borrarImagen(imagen);

  res.json({
    mensaje: "Producto eliminado correctamente",
    id: producto._id,
  });
}

// POST /api/productos/:id/stock { delta, nota?, tipo? }
// Tipos: entrada, devolucion (+), salida, merma (-), ajuste, conciliacion (+/-)
export async function ajustarStock(req, res) {
  const delta = redondear(leerNumero(req.body.delta), 3);

  if (!Number.isFinite(delta) || delta === 0) {
    throw new ErrorHttp(
      400,
      "La cantidad debe ser un número distinto de cero"
    );
  }

  const tipo = req.body.tipo ?? (delta > 0 ? "entrada" : "salida");
  const tiposValidos = ["entrada", "salida", "ajuste", "merma", "devolucion", "conciliacion"];
  if (!tiposValidos.includes(tipo)) throw new ErrorHttp(400, "El tipo de movimiento no es válido");
  if ((tipo === "entrada" || tipo === "devolucion") && delta < 0) {
    throw new ErrorHttp(400, `Una ${tipo} debe sumar existencias`);
  }
  if ((tipo === "salida" || tipo === "merma") && delta > 0) {
    throw new ErrorHttp(400, `Una ${tipo} debe restar existencias`);
  }

  const nota = String(req.body.nota ?? "").trim().slice(0, 200);
  const exigeNota = req.usuario?.rol === "empleado" || ["merma", "devolucion", "ajuste", "conciliacion", "salida"].includes(tipo);
  if (exigeNota && nota.length < 3) {
    throw new ErrorHttp(400, `Debes indicar un motivo (mínimo 3 caracteres) para registrar una ${tipo}`);
  }

  const existente = await buscarProducto(req.params.id);
  exigirCantidadAdmitida(existente.unidad, delta, existente.nombre);

  const producto = await registrarMovimiento({
    productoId: req.params.id,
    delta,
    tipo,
    nota,
    usuario: req.usuario,
  });

  res.json(producto);
}

// POST /api/productos/:id/conciliar { conteoFisico, nota }
export async function conciliarStock(req, res) {
  const conteoFisico = redondear(leerNumero(req.body.conteoFisico), 3);
  if (!Number.isFinite(conteoFisico) || conteoFisico < 0) {
    throw new ErrorHttp(400, "El conteo físico debe ser 0 o mayor");
  }

  const existente = await buscarProducto(req.params.id);
  exigirCantidadAdmitida(existente.unidad, conteoFisico, existente.nombre);

  const delta = redondear(conteoFisico - existente.stock, 3);
  if (delta === 0) {
    return res.json({ producto: existente, diferencia: 0, mensaje: "El inventario físico coincide con el digital" });
  }

  const nota = String(req.body.nota ?? "").trim().slice(0, 200);
  if (nota.length < 3) {
    throw new ErrorHttp(400, "Indica el motivo o detalle de la diferencia encontrada (mínimo 3 caracteres)");
  }

  const producto = await registrarMovimiento({
    productoId: req.params.id,
    delta,
    tipo: "conciliacion",
    nota: `Conciliación física (${existente.stock} -> ${conteoFisico}): ${nota}`.slice(0, 200),
    usuario: req.usuario,
  });

  res.json({ producto, diferencia: delta });
}

// GET /api/productos/movimientos/historial?tipo=&buscar=&limite=100
export async function listarTodosMovimientos(req, res) {
  const { tipo, buscar } = req.query;
  const filtro = {};
  if (typeof tipo === "string" && tipo.trim()) {
    filtro.tipo = tipo.trim();
  }
  if (typeof buscar === "string" && buscar.trim()) {
    const regex = { $regex: escaparRegex(buscar.trim()), $options: "i" };
    filtro.$or = [{ nombreProducto: regex }, { usuarioNombre: regex }, { nota: regex }];
  }
  const limite = Math.min(Math.max(Number(req.query.limite) || 100, 1), 300);

  res.json(await MovimientoStock.find(filtro).sort({ createdAt: -1 }).limit(limite));
}

// GET /api/productos/:id/movimientos?limite=50
// Devuelve los movimientos más recientes primero.
export async function listarMovimientos(req, res) {
  const limite = Math.min(
    Math.max(Number(req.query.limite) || 50, 1),
    200
  );

  res.json(
    await MovimientoStock.find({
      producto: req.params.id,
    })
      .sort({ createdAt: -1 })
      .limit(limite)
  );
}
