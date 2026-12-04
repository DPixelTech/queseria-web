import { DECIMALES_STOCK, UNIDADES } from "../config/constantes.js";
import { ErrorHttp } from "./errores.js";

const redondearStock = (valor) => {
  const factor = 10 ** DECIMALES_STOCK;
  return Math.round((valor + Number.EPSILON) * factor) / factor;
};

// ¿Se admite esta cantidad para esa unidad? Las unidades desconocidas (productos antiguos) se aceptan como están.
export const cantidadAdmitida = (unidad, cantidad) => {
  if (!Number.isFinite(cantidad)) return false;
  if (UNIDADES[unidad]?.decimales === false) return Number.isInteger(cantidad);
  return redondearStock(cantidad) === cantidad;
};

// Lanza un error 400 si la cantidad no corresponde a la unidad (por ejemplo, 2.5 trenzas)
export function exigirCantidadAdmitida(unidad, cantidad, nombreProducto = "el producto") {
  if (!Number.isFinite(cantidad)) {
    throw new ErrorHttp(400, `La cantidad de ${nombreProducto} no es válida`);
  }
  if (UNIDADES[unidad]?.decimales === false && !Number.isInteger(cantidad)) {
    throw new ErrorHttp(400, `Las cantidades de ${nombreProducto} (${unidad}) deben ser números enteros`);
  }
  if (!cantidadAdmitida(unidad, cantidad)) {
    throw new ErrorHttp(400, `La cantidad de ${nombreProducto} admite máximo ${DECIMALES_STOCK} decimales`);
  }
}