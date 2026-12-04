import { subirImagen } from "../config/cloudinary.js";
import { FORMATOS_IMAGEN, exigirArchivoValido } from "../middlewares/subida.js";
import { ErrorHttp } from "../utils/errores.js";

// POST /api/imagenes (campo "imagen") -> { imagen: "nombre corto en Cloudinary" }
export async function subirFoto(req, res) {
  exigirArchivoValido(req.file, FORMATOS_IMAGEN);
  try {
    res.status(201).json({ imagen: await subirImagen(req.file) });
  } catch (error) {
    console.error("Cloudinary:", error.message);
    throw new ErrorHttp(502, "No se pudo subir la imagen. Revisa las claves de Cloudinary en el .env");
  }
}

