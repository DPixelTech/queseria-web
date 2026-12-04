import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import "./preparar.js";

const { abrirCaja, cerrarYEnviarCaja, revisarCierreCaja } = await import("../services/cierreService.js");
const { default: CierreCaja } = await import("../models/CierreCaja.js");
const { default: Venta } = await import("../models/venta.js");
const { default: Contador } = await import("../models/Contador.js");
const { default: Notificacion } = await import("../models/Notificacion.js");

const empleado = { id: "665f1f1f1f1f1f1f1f1f1fa1", nombre: "Ana Cajera", rol: "empleado" };
const admin = { id: "665f1f1f1f1f1f1f1f1f1fa0", nombre: "Admin Quesería", rol: "admin" };

let cierres, ventas, notificaciones;

beforeEach(() => {
  cierres = [];
  ventas = [
    { usuario: empleado.id, total: 10000, metodoPago: "efectivo", createdAt: new Date() },
    { usuario: empleado.id, total: 5500, metodoPago: "sinpe", createdAt: new Date() },
    { usuario: empleado.id, total: 3500, metodoPago: "tarjeta", createdAt: new Date() },
  ];
  notificaciones = [];

  Contador.findOneAndUpdate = async () => ({ valor: cierres.length + 1 });
  Venta.find = () => ({ lean: async () => ventas });

  CierreCaja.findOne = async (f) => cierres.find((c) => (!f._id || c._id === f._id) && (!f.usuario || c.usuario === f.usuario) && (!f.estado || c.estado === f.estado)) || null;
  CierreCaja.findById = async (id) => cierres.find((c) => c._id === id) || null;
  CierreCaja.create = async (datos) => {
    const c = { _id: `cierre-${cierres.length + 1}`, ...datos };
    cierres.push(c);
    return c;
  };
  CierreCaja.findOneAndUpdate = async (filtro, update) => {
    const c = cierres.find((x) => {
      if (x._id !== filtro._id) return false;
      if (filtro.usuario && x.usuario !== filtro.usuario) return false;
      if (typeof filtro.estado === "string" && x.estado !== filtro.estado) return false;
      if (filtro.estado?.$in && !filtro.estado.$in.includes(x.estado)) return false;
      return true;
    });
    if (!c) return null;
    Object.assign(c, update.$set);
    return c;
  };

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

test("abrirCaja crea turno y evita dos cajas abiertas simultáneas", async () => {
  const caja = await abrirCaja({ montoInicial: 20000, usuario: empleado });
  assert.equal(caja.estado, "abierta");
  assert.equal(caja.montoInicial, 20000);

  await assert.rejects(
    abrirCaja({ montoInicial: 10000, usuario: empleado }),
    (e) => e.status === 409,
  );
});

test("cerrarYEnviarCaja calcula métodos de pago, esperado, diferencia, bloquea reenvío y notifica al admin", async () => {
  const caja = await abrirCaja({ montoInicial: 20000, usuario: empleado });

  const cierre = await cerrarYEnviarCaja({
    cierreId: caja._id,
    entradasEfectivo: 2000,
    salidasEfectivo: 1000,
    gastosAutorizados: 1500,
    efectivoContado: 29000, // esperado: 20000 + 10000 + 2000 - 1000 - 1500 = 29500 -> dif -500
    observaciones: "Faltan ₡500 en monedas",
    usuario: empleado,
  });

  assert.equal(cierre.estado, "enviado");
  assert.equal(cierre.ventasTotal, 19000);
  assert.equal(cierre.ventasEfectivo, 10000);
  assert.equal(cierre.ventasSinpe, 5500);
  assert.equal(cierre.ventasTarjeta, 3500);
  assert.equal(cierre.efectivoEsperado, 29500);
  assert.equal(cierre.diferencia, -500);
  assert.equal(notificaciones.length, 1);
  assert.equal(notificaciones[0].tipo, "cierre_caja");
  assert.equal(notificaciones[0].destinatarioRol, "admin");

  // No puede modificarse después de enviado
  await assert.rejects(
    cerrarYEnviarCaja({ cierreId: caja._id, efectivoContado: 29500, usuario: empleado }),
    (e) => e.status === 409,
  );
});

test("revisarCierreCaja permite observar o aprobar, guarda quién revisó y notifica al empleado", async () => {
  const caja = await abrirCaja({ montoInicial: 10000, usuario: empleado });
  const cierre = await cerrarYEnviarCaja({ cierreId: caja._id, efectivoContado: 20000, usuario: empleado });

  const observado = await revisarCierreCaja({
    cierreId: cierre._id,
    decision: "observado",
    observacionAdmin: "Revisar comprobante SINPE",
    admin,
  });

  assert.equal(observado.estado, "observado");
  assert.equal(observado.revisadoPorNombre, admin.nombre);
  assert.equal(notificaciones[0].leida, true);
  assert.equal(notificaciones[1].destinatario, empleado.id);
  assert.equal(notificaciones[1].tipo, "cierre_revisado");

  const aprobado = await revisarCierreCaja({
    cierreId: cierre._id,
    decision: "aprobado",
    observacionAdmin: "Todo aclarado",
    admin,
  });
  assert.equal(aprobado.estado, "aprobado");
});
