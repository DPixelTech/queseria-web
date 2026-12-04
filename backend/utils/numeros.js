
import { ErrorHttp } from "./errores.js";
import { exigirCantidadAdmitida as validarUnidadCantidad } from "./unidades.js";

// Redondea un valor a la cantidad de decimales indicada.
export const redondear = (valor, decimales = 0) => {
  const factor = 10 ** decimales;
  return Math.round((valor + Number.EPSILON) * factor) / factor;
};

// Convierte a número solo si el valor realmente lo es.
export const leerNumero = (valor) => {
  if (typeof valor === "number") return valor;
  if (typeof valor === "string" && valor.trim() !== "") return Number(valor);
  return NaN;
};

// Valida que la cantidad sea positiva y corresponda a la unidad del producto.
export function exigirCantidadAdmitida(unidad, cantidad, nombre = "Producto") {
  if (!Number.isFinite(cantidad) || cantidad <= 0) {
    throw new ErrorHttp(400, `La cantidad de ${nombre} debe ser mayor que cero`);
  }
  validarUnidadCantidad(unidad, cantidad, nombre);
}
