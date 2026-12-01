import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ErrorScreen } from './ErrorScreen'

function Boom(): never {
  throw new Error('test crash')
}

describe('crash safety net', () => {
  it('shows a reload screen with the error instead of a blank page', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <ErrorScreen>
        <Boom />
      </ErrorScreen>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Data anda masih selamat')
    expect(screen.getByRole('button', { name: 'Baiki & muat semula / Repair & reload' })).toBeInTheDocument()
    expect(screen.getByText(/test crash/)).toBeInTheDocument()
    spy.mockRestore()
  })
})
