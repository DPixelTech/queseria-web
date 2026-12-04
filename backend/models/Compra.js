import mongoose from "mongoose";

const lineaCompraSchema = new mongoose.Schema({
  producto:      { type: mongoose.Schema.Types.ObjectId, ref: "Producto", required: true },
  nombre:        { type: String, required: true },
  codigo:        { type: String, default: "" },
  unidad:        { type: String, default: "unidades" },
  cantidad:      { type: Number, required: true, min: 0.001 },
  costoUnitario: { type: Number, required: true, min: 0 },
  subtotal:      { type: Number, required: true, min: 0 },
}, { _id: false });

export const comprobanteSchema = new mongoose.Schema({
  publicId:       { type: String, required: true },
  url:            { type: String, required: true },
  formato:        { type: String, default: "" },
  mimeType:       { type: String, default: "" },
  bytes:          { type: Number, default: 0 },
  nombreOriginal: { type: String, default: "" },
  sha256:         { type: String, default: "" },
  tipoDocumento:  { type: String, enum: ["compra", "venta"], required: true },
  subidoPor:      { type: String, default: "" },
  subidoEn:       { type: Date, default: Date.now },
}, { _id: false });

const compraSchema = new mongoose.Schema({
  numero:         { type: Number, required: true, unique: true },
  proveedor:      { type: String, required: true, trim: true, maxlength: 120 },
  numeroFactura:  { type: String, default: "", trim: true, maxlength: 60 },
  fechaCompra:    { type: Date, default: Date.now },
  metodoPago:     { type: String, enum: ["efectivo", "sinpe", "tarjeta", "transferencia"], default: "efectivo" },
  productos:      { type: [lineaCompraSchema], validate: (lineas) => lineas.length > 0 },
  total:          { type: Number, required: true, min: 0 },
  notas:          { type: String, default: "", trim: true, maxlength: 300 },
  comprobante:    { type: comprobanteSchema, default: null },
  idempotencyKey: { type: String, trim: true, maxlength: 100 },
  usuario:        { type: mongoose.Schema.Types.ObjectId, ref: "Usuario" },
  usuarioNombre:  { type: String, default: "" },
}, { timestamps: true });

compraSchema.index({ createdAt: -1 });
compraSchema.index({ fechaCompra: -1 });
compraSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string", $gt: "" } } }
);
compraSchema.index(
  { "comprobante.sha256": 1 },
  { unique: true, partialFilterExpression: { "comprobante.sha256": { $type: "string", $gt: "" } } }
);

export default mongoose.model("Compra", compraSchema);
