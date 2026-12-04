import mongoose from "mongoose";

export const ESTADOS_CIERRE = ["abierta", "enviado", "aprobado", "observado"];

const cierreCajaSchema = new mongoose.Schema({
  numero:            { type: Number, required: true, unique: true },
  usuario:           { type: mongoose.Schema.Types.ObjectId, ref: "Usuario", required: true },
  usuarioNombre:     { type: String, required: true },
  estado:            { type: String, enum: ESTADOS_CIERRE, default: "abierta" },
  fechaApertura:     { type: Date, default: Date.now },
  fechaCierre:       { type: Date },
  montoInicial:      { type: Number, required: true, min: 0 },
  ventasTotal:       { type: Number, default: 0, min: 0 },
  cantidadVentas:    { type: Number, default: 0, min: 0 },
  ventasEfectivo:    { type: Number, default: 0, min: 0 },
  ventasSinpe:       { type: Number, default: 0, min: 0 },
  ventasTarjeta:     { type: Number, default: 0, min: 0 },
  entradasEfectivo:  { type: Number, default: 0, min: 0 },
  salidasEfectivo:   { type: Number, default: 0, min: 0 },
  gastosAutorizados: { type: Number, default: 0, min: 0 },
  efectivoEsperado:  { type: Number, default: 0 },
  efectivoContado:   { type: Number, default: 0, min: 0 },
  diferencia:        { type: Number, default: 0 },
  observaciones:     { type: String, default: "", trim: true, maxlength: 400 },
  revisadoPor:       { type: mongoose.Schema.Types.ObjectId, ref: "Usuario" },
  revisadoPorNombre: { type: String, default: "" },
  revisadoEn:        { type: Date },
  observacionAdmin:  { type: String, default: "", trim: true, maxlength: 400 },
}, { timestamps: true });

cierreCajaSchema.index({ usuario: 1, estado: 1 });
cierreCajaSchema.index({ createdAt: -1 });

export default mongoose.model("CierreCaja", cierreCajaSchema);
