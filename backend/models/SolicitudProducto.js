import mongoose from "mongoose";
import { LISTA_UNIDADES } from "../config/constantes.js";

export const ESTADOS_SOLICITUD = ["pendiente", "aprobada", "rechazada"];

const solicitudProductoSchema = new mongoose.Schema({
  nombre:             { type: String, required: true, trim: true, maxlength: 120 },
  nombreClave:        { type: String, required: true, trim: true },
  codigo:             { type: String, default: "", trim: true, uppercase: true, maxlength: 40 },
  categoria:          { type: String, default: "Sin categoria", trim: true, maxlength: 60 },
  presentacion:       { type: String, default: "", trim: true, maxlength: 60 },
  unidad:             { type: String, enum: LISTA_UNIDADES, default: "unidades" },
  cantidad:           { type: Number, default: 0, min: 0 },
  precioVenta:        { type: Number, required: true, min: 0 },
  precioCompra:       { type: Number, default: 0, min: 0 },
  descripcion:        { type: String, default: "", trim: true, maxlength: 500 },
  fechaSolicitud:     { type: Date, default: Date.now },
  estado:             { type: String, enum: ESTADOS_SOLICITUD, default: "pendiente" },
  solicitadoPor:      { type: mongoose.Schema.Types.ObjectId, ref: "Usuario", required: true },
  solicitadoPorNombre:{ type: String, required: true },
  revisadoPor:        { type: mongoose.Schema.Types.ObjectId, ref: "Usuario" },
  revisadoPorNombre:  { type: String, default: "" },
  revisadoEn:         { type: Date },
  motivoRechazo:      { type: String, default: "", trim: true, maxlength: 250 },
  productoCreado:     { type: mongoose.Schema.Types.ObjectId, ref: "Producto" },
}, { timestamps: true });

solicitudProductoSchema.index({ estado: 1, createdAt: -1 });
solicitudProductoSchema.index({ solicitadoPor: 1, createdAt: -1 });

export default mongoose.model("SolicitudProducto", solicitudProductoSchema);
