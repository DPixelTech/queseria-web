import multer from "multer";
import { ErrorHttp } from "../utils/errores.js";

const FORMATOS_IMAGEN = ["image/jpeg", "image/png", "image/webp"];
const FORMATOS_COMPROBANTE = [...FORMATOS_IMAGEN, "application/pdf"];
const MAX_BYTES = 5 * 1024 * 1024;

// Verifica la firma binaria (magic bytes) real del buffer para evitar archivos renombrados
export function detectarTipoReal(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return "image/png";
  }
  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  // PDF: %PDF-
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") return "application/pdf";
  return null;
}

export function exigirArchivoValido(archivo, formatosPermitidos = FORMATOS_IMAGEN) {
  if (!archivo) throw new ErrorHttp(400, "No se recibió ningún archivo");
  const tipoReal = detectarTipoReal(archivo.buffer);
  if (!tipoReal || !formatosPermitidos.includes(tipoReal)) {
    throw new ErrorHttp(400, "El contenido del archivo no coincide con un formato permitido");
  }
  return tipoReal;
}

// Recibe UNA imagen en el campo "imagen" (JPG, PNG o WebP, máx. 5 MB) y la deja en memoria
export const recibirImagen = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, archivo, cb) => {
    if (FORMATOS_IMAGEN.includes(archivo.mimetype)) return cb(null, true);
    cb(new ErrorHttp(400, "Solo se aceptan imágenes JPG, PNG o WebP"));
  },
}).single("imagen");

// Recibe UN comprobante en el campo "comprobante" (JPG, PNG, WebP o PDF, máx. 5 MB)
export const recibirComprobante = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, archivo, cb) => {
    if (FORMATOS_COMPROBANTE.includes(archivo.mimetype)) return cb(null, true);
    cb(new ErrorHttp(400, "Solo se aceptan comprobantes en JPG, PNG, WebP o PDF"));
  },
}).single("comprobante");

export { FORMATOS_COMPROBANTE, FORMATOS_IMAGEN };
