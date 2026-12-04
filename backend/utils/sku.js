import { siguienteNumero } from "../models/Contador.js";
import Producto from "../models/Producto.js";
import { claveDeTexto } from "./texto.js";

export function prefijoCategoria(categoria = "") {
  const limpio = claveDeTexto(categoria).replace(/[^a-z0-9]/g, "").toUpperCase();
  if (!limpio || limpio === "SINCATEGORIA") return "PROD";
  return limpio.slice(0, 4);
}

// Genera un código SKU único con formato PREFIJO-001, PREFIJO-002, ...
export async function generarSkuUnico(categoria = "") {
  const prefijo = prefijoCategoria(categoria);
  for (let intento = 0; intento < 20; intento++) {
    const num = await siguienteNumero(`sku-${prefijo}`);
    const codigo = `${prefijo}-${String(num).padStart(3, "0")}`;
    const existe = await Producto.exists({ codigo, activo: true });
    if (!existe) return codigo;
  }
  return `${prefijo}-${Date.now().toString().slice(-6)}`;
}
