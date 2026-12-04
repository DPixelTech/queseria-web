import { v2 as cloudinary } from "cloudinary";
import crypto from "node:crypto";
import { config } from "./env.js";

cloudinary.config(config.cloudinary);

const CARPETA = "queseria";

export const hashBuffer = (buffer) => crypto.createHash("sha256").update(buffer).digest("hex");

// Recibe el archivo que leyó multer (en memoria) y devuelve el nombre corto de la foto (public_id).
export function subirImagen(archivo) {
  return new Promise((resolver, rechazar) => {
    const flujo = cloudinary.uploader.upload_stream(
      { folder: CARPETA, resource_type: "image" },
      (error, resultado) => (error ? rechazar(error) : resolver(resultado.public_id))
    );
    flujo.end(archivo.buffer);
  });
}

// Sube un comprobante (imagen o PDF) a una carpeta separada por tipo ("compras" o "ventas")
export function subirComprobante(archivo, subcarpeta = "compras", tipoReal = archivo.mimetype) {
  const esPdf = tipoReal === "application/pdf";
  const folder = `${CARPETA}/comprobantes/${subcarpeta}`;
  return new Promise((resolver, rechazar) => {
    const flujo = cloudinary.uploader.upload_stream(
      { folder, resource_type: esPdf ? "raw" : "image", ...(esPdf ? { format: "pdf" } : {}) },
      (error, resultado) => {
        if (error) return rechazar(error);
        resolver({
          publicId: resultado.public_id,
          url: resultado.secure_url,
          formato: esPdf ? "pdf" : (resultado.format || "imagen"),
          mimeType: tipoReal,
          bytes: archivo.size,
          nombreOriginal: String(archivo.originalname || "comprobante").slice(0, 120),
          sha256: hashBuffer(archivo.buffer),
        });
      }
    );
    flujo.end(archivo.buffer);
  });
}

// Borra una foto o comprobante de Cloudinary. Si falla no tumba la operación principal.
export async function borrarImagen(publicId, resourceType = "image") {
  if (!publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch (error) {
    console.error("No se pudo borrar el archivo:", publicId, error.message);
  }
}
