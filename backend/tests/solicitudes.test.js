import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import "./preparar.js";

const {
  aprobarSolicitudProducto,
  crearSolicitudProducto,
  rechazarSolicitudProducto,
} = await import("../services/solicitudService.js");
const { default: Categoria } = await import("../models/Categoria.js");
const { default: Producto } = await import("../models/Producto.js");
const { default: SolicitudProducto } = await import("../models/SolicitudProducto.js");
const { default: Notificacion } = await import("../models/Notificacion.js");
const { default: MovimientoStock } = await import("../models/MovimientoStock.js");

const empleado = { id: "665f1f1f1f1f1f1f1f1f1fa1", nombre: "Carlos Empleado", rol: "empleado" };
const admin = { id: "665f1f1f1f1f1f1f1f1f1fa0", nombre: "Admin Principal", rol: "admin" };

let solicitudes, notificaciones, productos, movimientos;

beforeEach(() => {
  solicitudes = [];
  notificaciones = [];
  productos = [];
  movimientos = [];

  Categoria.find = () => ({ lean: async () => [] });
  Categoria.updateOne = async () => ({});

  Producto.distinct = async () => [];
  Producto.exists = async (f) => productos.some((p) => p.activo !== false && (!f.codigo || p.codigo === f.codigo));
  Producto.create = async (datos) => {
    const p = { _id: `prod-${productos.length + 1}`, ...datos };
    productos.push(p);
    return p;
  };
  Producto.findOneAndUpdate = async ({ _id }, pipeline) => {
    const p = productos.find((x) => x._id === _id);
    if (!p) return null;
    const delta = pipeline[0].$set.stock.$round[0].$add[1];
    p.stock = Math.round((p.stock + delta) * 1000) / 1000;
    return p;
  };

  MovimientoStock.create = async (datos) => { movimientos.push(datos); return datos; };

  SolicitudProducto.exists = async (filtro) => {
    return solicitudes.some((s) => {
      if (filtro.estado && s.estado !== filtro.estado) return false;
      if (filtro.$or) {
        return filtro.$or.some((cond) =>
          (cond.nombreClave && s.nombreClave === cond.nombreClave) ||
          (cond.codigo && s.codigo === cond.codigo)
        );
      }
      return true;
    });
  };
  SolicitudProducto.create = async (datos) => {
    const s = {
      _id: `sol-${solicitudes.length + 1}`,
      ...datos,
      save: async function save() { return this; },
    };
    solicitudes.push(s);
    return s;
  };
  SolicitudProducto.findOneAndUpdate = async (filtro, update) => {
    const s = solicitudes.find((x) => x._id === filtro._id && x.estado === filtro.estado);
    if (!s) return null;
    Object.assign(s, update.$set);
    return s;
  };
  SolicitudProducto.findById = async (id) => solicitudes.find((x) => x._id === id) || null;

  Notificacion.create = async (datos) => {
    const n = { _id: `not-${notificaciones.length + 1}`, leida: false, ...datos };
    notificaciones.push(n);
    return n;
  };
  Notificacion.updateMany = async (filtro, update) => {
    for (const n of notificaciones) {
      if (n.referenciaId === filtro.referenciaId && n.tipo === filtro.tipo) {
        n.leida = update.$set.leida;
      }
    }
  };
});

test("empleado solicita producto, genera notificación al admin y evita duplicados pendientes", async () => {
  const sol = await crearSolicitudProducto({
    datos: {
      nombre: "Pan Baguette",
      codigo: "pan-01",
      categoria: "Pan",
      unidad: "unidades",
      cantidad: 12,
      precioVenta: 1200,
      descripcion: "Recién horneado",
    },
    usuario: empleado,
  });

  assert.equal(sol.estado, "pendiente");
  assert.equal(sol.codigo, "PAN-01");
  assert.equal(productos.length, 0); // no se incorpora sin autorización
  assert.equal(notificaciones.length, 1);
  assert.equal(notificaciones[0].destinatarioRol, "admin");

  await assert.rejects(
    crearSolicitudProducto({
      datos: { nombre: "pan baguette", codigo: "PAN-01", unidad: "unidades", precioVenta: 1200 },
      usuario: empleado,
    }),
    (e) => e.status === 409,
  );
});

test("admin aprueba solicitud: crea producto, registra stock inicial y notifica al empleado", async () => {
  const sol = await crearSolicitudProducto({
    datos: { nombre: "Queso Madurado", codigo: "QM-1", unidad: "kg", cantidad: 2.5, precioVenta: 6500 },
    usuario: empleado,
  });

  const aprobada = await aprobarSolicitudProducto({ solicitudId: sol._id, admin });
  assert.equal(aprobada.estado, "aprobada");
  assert.equal(aprobada.revisadoPorNombre, admin.nombre);
  assert.equal(productos.length, 1);
  assert.equal(productos[0].stock, 2.5);
  assert.equal(movimientos.length, 1);
  assert.equal(movimientos[0].tipo, "entrada");
  assert.equal(notificaciones[0].leida, true);
  assert.equal(notificaciones[1].destinatario, empleado.id);
});

test("admin rechaza solicitud y no permite aprobarla después", async () => {
  const sol = await crearSolicitudProducto({
    datos: { nombre: "Helado Mora", unidad: "unidades", cantidad: 5, precioVenta: 900 },
    usuario: empleado,
  });

  const rechazada = await rechazarSolicitudProducto({ solicitudId: sol._id, motivo: "Proveedor sin stock", admin });
  assert.equal(rechazada.estado, "rechazada");
  assert.equal(rechazada.motivoRechazo, "Proveedor sin stock");
  assert.equal(productos.length, 0);

  await assert.rejects(
    aprobarSolicitudProducto({ solicitudId: sol._id, admin }),
    (e) => e.status === 409,
  );
});
