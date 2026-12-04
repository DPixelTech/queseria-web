import Modal from './Modal'
import Icon from './Icon'

// Visor reutilizable de comprobantes de Compra o Venta (imagen o PDF)
export default function VoucherModal({ voucher, title = 'Comprobante adjunto', onClose }) {
  if (!voucher) return null
  const esPdf = voucher.formato === 'pdf' || voucher.mimeType === 'application/pdf'
  const tipoEtiqueta = voucher.tipoDocumento === 'venta' ? 'Comprobante de Venta' : 'Comprobante de Compra'

  return (
    <Modal title={title} onClose={onClose} wide>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-linea2 bg-campo/60 px-3 py-2 font-mono text-xs">
          <span className="estado estado-normal">{tipoEtiqueta}</span>
          <span className="truncate text-apagado">{voucher.nombreOriginal || 'Archivo adjunto'}</span>
          {voucher.subidoPor && <span className="text-tenue">Por: {voucher.subidoPor}</span>}
        </div>

        {esPdf ? (
          <div className="space-y-3 rounded-xl border border-linea2 bg-campo p-4 text-center">
            <p className="text-sm text-titulo">Documento PDF adjunto</p>
            <iframe src={voucher.url} title={title} className="h-96 w-full rounded-lg border border-linea bg-white" />
            <a href={voucher.url} target="_blank" rel="noopener noreferrer" className="boton-oro inline-flex">
              <Icon name="descargar" size={14} />Abrir / Descargar PDF
            </a>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-linea2 bg-campo p-3">
            <img src={voucher.url} alt={title} className="max-h-[460px] w-auto rounded-lg object-contain" />
            <a href={voucher.url} target="_blank" rel="noopener noreferrer" className="boton-suave">
              <Icon name="descargar" size={14} />Abrir en nueva pestaña
            </a>
          </div>
        )}

        <div className="flex justify-end">
          <button type="button" className="boton-suave" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </Modal>
  )
}
