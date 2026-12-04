import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import ProductModal from './ProductModal'
const guardarMock = vi.fn().mockResolvedValue({ ok: true })
const crearCategoriaMock = vi.fn().mockResolvedValue({ ok: true, nombre: 'Postres' })
vi.mock('../../hooks/useProducts', () => ({
  useProducts: () => ({
    categorias: ['Quesos', 'Lácteos'],
    guardar: guardarMock,
    crearCategoria: crearCategoriaMock,
  }),
}))
vi.mock('../../hooks/useCapabilities', () => ({
  useCapabilities: () => ({ full: true }),
}))
describe('ProductModal (SKU automático, presentación, categorías y unidades)', () => {
  it('oculta el campo manual de SKU, permite escribir presentación y cambia etiqueta en gramos', async () => {
    const user = userEvent.setup()
    render(<ProductModal product={null} onClose={vi.fn()} />)
    expect(screen.queryByRole('switch', { name: /Aplicar I\.V\.A\./i })).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Código \/ SKU/i)).not.toBeInTheDocument()
    const inputPres = screen.getByLabelText(/Presentación \/ Contenido neto/i)
    await user.type(inputPres, '500g')
    expect(inputPres).toHaveValue('500g')
    const selectCat = screen.getByLabelText('Categoría')
    await user.selectOptions(selectCat, '__nueva__')
    expect(screen.getByTestId('nueva-categoria')).toBeInTheDocument()
    const selectUnidad = screen.getByLabelText('Se vende por')
    expect(screen.getByRole('option', { name: 'Gramos (g)' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Mililitros (ml)' })).toBeInTheDocument()
    expect(selectUnidad).toHaveValue('unidades')
    await user.selectOptions(selectUnidad, 'g')
    expect(screen.getByLabelText(/Cantidad \/ Peso en gramos/i)).toBeInTheDocument()
  })
})