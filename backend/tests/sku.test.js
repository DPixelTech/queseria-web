import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import "./preparar.js";

const { generarSkuUnico, prefijoCategoria } = await import("../utils/sku.js");
const { default: Contador } = await import("../models/Contador.js");
const { default: Producto } = await import("../models/Producto.js");

let contadores, existentes;

beforeEach(() => {
  contadores = {};
  existentes = new Set(["QUES-001"]);

  Contador.findOneAndUpdate = async ({ _id }) => {
    contadores[_id] = (contadores[_id] || 0) + 1;
    return { valor: contadores[_id] };
  };
  Producto.exists = async ({ codigo }) => existentes.has(codigo);
});

test("prefijoCategoria normaliza tildes y asigna prefijos claros", () => {
  assert.equal(prefijoCategoria("Quesos"), "QUES");
  assert.equal(prefijoCategoria("Lácteos"), "LACT");
  assert.equal(prefijoCategoria("Pan"), "PAN");
  assert.equal(prefijoCategoria("Sin categoria"), "PROD");
});

test("generarSkuUnico genera correlativos únicos evitando colisiones", async () => {
  const sku1 = await generarSkuUnico("Quesos");
  assert.equal(sku1, "QUES-002"); // salta QUES-001 que ya existía
  const sku2 = await generarSkuUnico("Lácteos");
  assert.equal(sku2, "LACT-001");
});
