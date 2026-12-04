import mongoose from "mongoose";

export const TIPOS_NOTIFICACION = [
  "solicitud_producto",
  "solicitud_resuelta",
  "cierre_caja",
  "cierre_revisado",
];

const notificacionSchema = new mongoose.Schema({
  destinatarioRol:  { type: String, default: "" }, // ej. "admin"
  destinatario:     { type: mongoose.Schema.Types.ObjectId, ref: "Usuario" },
  tipo:             { type: String, enum: TIPOS_NOTIFICACION, required: true },
  titulo:           { type: String, required: true, trim: true, maxlength: 140 },
  mensaje:          { type: String, required: true, trim: true, maxlength: 400 },
  referenciaId:     { type: mongoose.Schema.Types.ObjectId },
  referenciaModelo: { type: String, default: "" },
  metadata:         { type: mongoose.Schema.Types.Mixed, default: {} },
  leida:            { type: Boolean, default: false },
  leidaEn:          { type: Date },
}, { timestamps: true });

notificacionSchema.index({ destinatarioRol: 1, leida: 1, createdAt: -1 });
notificacionSchema.index({ destinatario: 1, leida: 1, createdAt: -1 });

export default mongoose.model("Notificacion", notificacionSchema);
