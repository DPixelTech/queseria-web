import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import SaleReceiptModal from './SaleReceiptModal'

describe('SaleReceiptModal', () => {
  it('muestra el comprobante nuevo sin IVA y con método de pago y cajero', () => {
    render(
      <SaleReceiptModal
        sale={{
          numero: 12,
          createdAt: '2026-12-03T20:47:00.000Z',
          productos: [{ nombre: 'Queso Cheddar', cantidad: 1, unidad: 'trenzas', precioUnitario: 3500, subtotal: 3500 }],
          subtotal: 3500,
          iva: 0,
          total: 3500,
          metodoPago: 'sinpe',
          referenciaPago: 'SINPE-1234',
          recibido: 3500,
          vuelto: 0,
          usuarioNombre: 'María Caja',
        }}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByText('LA QUESERÍA')).toBeInTheDocument()
    expect(screen.getByText('Venta N.º 12')).toBeInTheDocument()
    expect(screen.getByText('SINPE Móvil')).toBeInTheDocument()
    expect(screen.getByText('SINPE-1234')).toBeInTheDocument()
    expect(screen.getByText('Cajero: María Caja')).toBeInTheDocument()
    expect(screen.queryByText(/IVA/i)).not.toBeInTheDocument()
  })

  it('conserva y muestra el IVA histórico sin modificar importes cuando la venta lo tenía', () => {
    render(
      <SaleReceiptModal
        sale={{
          numero: 1,
          createdAt: '2026-12-03T20:47:00.000Z',
          productos: [{ nombre: 'queso chedar', cantidad: 1, unidad: 'trenzas', precioUnitario: 3500, subtotal: 3500 }],
          subtotal: 3500,
          iva: 455,
          total: 3955,
          metodoPago: 'efectivo',
          recibido: 5000,
          vuelto: 1045,
          usuarioNombre: 'Administrador Holly Cow',
        }}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByText('IVA (histórico):')).toBeInTheDocument()
    expect(screen.getByText('₡3 955')).toBeInTheDocument()
  })
})
