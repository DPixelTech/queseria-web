import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import "./preparar.js";

const { ajustarStock, conciliarStock } = await import("../controllers/productosController.js");
const { default: Producto } = await import("../models/Producto.js");
const { default: MovimientoStock } = await import("../models/MovimientoStock.js");

const ID_P = "665f1f1f1f1f1f1f1f1f1f01";
const usuario = { id: "665f1f1f1f1f1f1f1f1f1faa", nombre: "Jefe Inventario" };

let stock, movimientos;

const mockRes = () => {
  const out = { statusCode: 200, body: null };
  return {
    status(c) { out.statusCode = c; return this; },
    json(b) { out.body = b; return out; },
    out,
  };
};

beforeEach(() => {
  stock = { [ID_P]: 5.5 };
  movimientos = [];

  Producto.findOne = async ({ _id }) => (_id === ID_P ? { _id: ID_P, nombre: "Queso Blanco", unidad: "kg", stock: stock[ID_P] } : null);
  Producto.findOneAndUpdate = async (filtro, pipeline) => {
    const id = String(filtro._id);
    const delta = pipeline[0].$set.stock.$round[0].$add[1];
    if (filtro.stock && stock[id] < filtro.stock.$gte) return null;
    stock[id] = Math.round((stock[id] + delta) * 1000) / 1000;
    return { _id: id, nombre: "Queso Blanco", unidad: "kg", stock: stock[id] };
  };
  Producto.exists = async () => true;
  MovimientoStock.create = async (datos) => { movimientos.push(datos); return datos; };
});

test("ajustarStock exige motivo en merma y registra movimiento con decimales", async () => {
  await assert.rejects(
    ajustarStock({ params: { id: ID_P }, body: { delta: -0.25, tipo: "merma", nota: "" }, usuario }, mockRes()),
    (e) => e.status === 400 && /motivo/i.test(e.message),
  );

  const res = mockRes();
  await ajustarStock(
    { params: { id: ID_P }, body: { delta: -0.25, tipo: "merma", nota: "Corte dañado" }, usuario },
    res,
  );
  assert.equal(stock[ID_P], 5.25);
  assert.equal(movimientos[0].tipo, "merma");
  assert.equal(movimientos[0].stockAnterior, 5.5);
  assert.equal(movimientos[0].stockNuevo, 5.25);
});

test("conciliarStock calcula diferencia física vs digital y registra conciliación", async () => {
  const resIgual = mockRes();
  await conciliarStock({ params: { id: ID_P }, body: { conteoFisico: 5.5, nota: "Ok" }, usuario }, resIgual);
  assert.equal(resIgual.out.body.diferencia, 0);
  assert.equal(movimientos.length, 0);

  const resDif = mockRes();
  await conciliarStock({ params: { id: ID_P }, body: { conteoFisico: 5.1, nota: "Conteo semanal" }, usuario }, resDif);
  assert.equal(resDif.out.body.diferencia, -0.4);
  assert.equal(stock[ID_P], 5.1);
  assert.equal(movimientos[0].tipo, "conciliacion");
});
