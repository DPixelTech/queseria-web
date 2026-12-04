import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import "./preparar.js";

const { reporteMensual, reporteSemanal } = await import("../services/reporteService.js");
const { default: Venta } = await import("../models/venta.js");
const { default: MovimientoStock } = await import("../models/MovimientoStock.js");
const { default: CierreCaja } = await import("../models/CierreCaja.js");

beforeEach(() => {
  let ventaCall = 0;
  Venta.aggregate = async () => {
    ventaCall += 1;
    // 1: totales mes actual, 2: totales mes anterior, 3: filas vendidos, 4: porDia
    if (ventaCall === 1) {
      return [{ _id: null, transacciones: 2, ingresos: 12000, ivaCobrado: 0, totalCobrado: 12000, costo: 7000, ganancia: 5000, unidades: 4 }];
    }
    if (ventaCall === 2) return [];
    if (ventaCall === 3) {
      return [
        { _id: "p1", nombre: "Queso Fresco", codigo: "QF1", unidad: "kg", vendidas: 1, ingresos: 4000, costo: 2500 },
        { _id: "p2", nombre: "Pan Baguette", codigo: "PB1", unidad: "unidades", vendidas: 3, ingresos: 8000, costo: 4500 },
      ];
    }
    return [{ dia: "2026-12-03", total: 12000, transacciones: 2, unidades: 4 }];
  };

  let movCall = 0;
  MovimientoStock.aggregate = async () => {
    movCall += 1;
    if (movCall === 1) return [{ _id: "p2", nombre: "Pan Baguette", unidad: "unidades", ingresadas: 10 }];
    return [
      { tipo: "venta", movimientos: 2, cantidadTotal: -4 },
      { tipo: "merma", movimientos: 1, cantidadTotal: -0.5 },
    ];
  };
  MovimientoStock.find = () => ({
    sort: () => ({
      limit: () => ({
        lean: async () => [{ _id: "m1", nombreProducto: "Queso Fresco", unidad: "kg", cantidad: -0.5, nota: "Vencido", usuarioNombre: "Jefe" }],
      }),
    }),
  });

  CierreCaja.find = () => ({
    sort: () => ({
      limit: () => ({
        lean: async () => [
          { _id: "c1", numero: 1, usuarioNombre: "Ana", ventasTotal: 12000, efectivoEsperado: 22000, efectivoContado: 21500, diferencia: -500, estado: "aprobado", fechaCierre: new Date() },
        ],
      }),
    }),
  });
});

test("reporteMensual incluye más vendidos por cantidad, resumen de movimientos, mermas y cierres con diferencias", async () => {
  const rep = await reporteMensual("2026-12");

  assert.equal(rep.masVendidos.length, 2);
  assert.equal(rep.masVendidos[0].nombre, "Pan Baguette");
  assert.equal(rep.masVendidos[0].vendidas, 3);
  assert.equal(rep.resumenMovimientos.length, 2);
  assert.equal(rep.mermas.length, 1);
  assert.equal(rep.cierres.cantidad, 1);
  assert.equal(rep.cierres.totalFaltantes, -500);
  assert.equal(rep.cierres.conDiferencia, 1);
});

test("reporteSemanal calcula rango de 7 días y devuelve metadata semanal", async () => {
  const rep = await reporteSemanal("2026-11-30");
  assert.equal(rep.tipo, "semanal");
  assert.equal(rep.semana, "2026-11-30");
  assert.equal(rep.semanaFin, "2026-12-06");
  assert.equal(rep.masVendidos.length, 2);
});
