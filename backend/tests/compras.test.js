import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import "./preparar.js";

const { detectarTipoReal, exigirArchivoValido, FORMATOS_COMPROBANTE } = await import("../middlewares/subida.js");
const { registrarCompra } = await import("../services/compraService.js");
const { default: Producto } = await import("../models/Producto.js");
const { default: Compra } = await import("../models/Compra.js");
const { default: MovimientoStock } = await import("../models/MovimientoStock.js");
const { default: Contador } = await import("../models/Contador.js");

const ID_P = "665f1f1f1f1f1f1f1f1f1f01";
const usuario = { id: "665f1f1f1f1f1f1f1f1f1faa", nombre: "Jefe Inventario" };

let stock, comprasGuardadas, movimientosGuardados;

beforeEach(() => {
  stock = { [ID_P]: 5 };
  comprasGuardadas = [];
  movimientosGuardados = [];

  const producto = { _id: ID_P, nombre: "Queso Fresco", codigo: "QF-1", unidad: "kg" };

  Producto.find = async ({ _id }) => _id.$in.map((id) => ({ ...producto, _id: id, stock: stock[id] }));
  Producto.findOneAndUpdate = async (filtro, pipeline) => {
    const id = String(filtro._id);
    const delta = pipeline[0].$set.stock.$round[0].$add[1];
    stock[id] = Math.round((stock[id] + delta) * 1000) / 1000;
    return { ...producto, stock: stock[id] };
  };
  Producto.updateOne = async () => {};
  Contador.findOneAndUpdate = async () => ({ valor: comprasGuardadas.length + 1 });
  Compra.findOne = async ({ idempotencyKey }) => comprasGuardadas.find((c) => c.idempotencyKey === idempotencyKey) || null;
  Compra.exists = async (filtro) => comprasGuardadas.some((c) => c.comprobante?.sha256 === filtro["comprobante.sha256"]);
  Compra.create = async (datos) => {
    const c = { _id: `compra-${comprasGuardadas.length + 1}`, ...datos };
    comprasGuardadas.push(c);
    return c;
  };
  Compra.deleteOne = async () => { comprasGuardadas.pop(); };
  MovimientoStock.insertMany = async (docs) => { movimientosGuardados.push(...docs); };
  MovimientoStock.deleteMany = async () => { movimientosGuardados.length = 0; };
});

test("detectarTipoReal valida magic bytes reales de JPG, PNG, WebP y PDF", () => {
  assert.equal(detectarTipoReal(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00])), "image/jpeg");
  assert.equal(detectarTipoReal(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "image/png");
  assert.equal(detectarTipoReal(Buffer.from("RIFF1234WEBP")), "image/webp");
  assert.equal(detectarTipoReal(Buffer.from("%PDF-1.7\n")), "application/pdf");
  assert.equal(detectarTipoReal(Buffer.from("MZ-fake-exe")), null);

  assert.throws(
    () => exigirArchivoValido({ buffer: Buffer.from("<html>malicioso</html>") }, FORMATOS_COMPROBANTE),
    (e) => e.status === 400,
  );
});

test("registrarCompra suma stock, guarda movimiento tipo compra y evita duplicados", async () => {
  const compra = await registrarCompra({
    proveedor: "Lácteos San Carlos",
    numeroFactura: "FAC-100",
    metodoPago: "sinpe",
    items: [{ producto: ID_P, cantidad: 2.5, costoUnitario: 2000 }],
    comprobante: {
      publicId: "queseria/comprobantes/compras/abc",
      url: "https://res.cloudinary.com/demo/raw/upload/abc.pdf",
      formato: "pdf",
      mimeType: "application/pdf",
      sha256: "hash-unico-1",
      tipoDocumento: "compra",
    },
    idempotencyKey: "compra-idem-1",
    usuario,
  });

  assert.equal(compra.total, 5000);
  assert.equal(stock[ID_P], 7.5);
  assert.equal(movimientosGuardados.length, 1);
  assert.equal(movimientosGuardados[0].tipo, "compra");
  assert.equal(movimientosGuardados[0].cantidad, 2.5);

  // Idempotencia: repetir la misma clave devuelve la misma compra sin volver a sumar stock
  const repetida = await registrarCompra({
    proveedor: "Lácteos San Carlos",
    items: [{ producto: ID_P, cantidad: 2.5, costoUnitario: 2000 }],
    idempotencyKey: "compra-idem-1",
    usuario,
  });
  assert.equal(repetida._id, compra._id);
  assert.equal(stock[ID_P], 7.5);

  // Comprobante duplicado (mismo sha256) en otra compra es rechazado con 409
  await assert.rejects(
    registrarCompra({
      proveedor: "Otro Proveedor",
      items: [{ producto: ID_P, cantidad: 1, costoUnitario: 2000 }],
      comprobante: {
        publicId: "x",
        url: "https://res.cloudinary.com/demo/raw/upload/x.pdf",
        sha256: "hash-unico-1",
        tipoDocumento: "compra",
      },
      usuario,
    }),
    (e) => e.status === 409,
  );
});
