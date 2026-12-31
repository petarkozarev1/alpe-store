import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import WithdrawalForm from '@/components/legal/WithdrawalForm'
import Footer from '@/components/layout/Footer'
import { LocaleProvider } from '@/components/i18n/LocaleProvider'
import TermsPage from '@/app/[locale]/terms/page'
import ReturnsPage from '@/app/[locale]/returns/page'

test('guest form has a separate review and explicit confirmation step', async () => {
  const mockFetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true, requestId: 'wd-demo', receivedAt: '2026-12-31T14:00:00Z' }) })
  const original = global.fetch
  global.fetch = mockFetch
  try {
    render(<WithdrawalForm locale="en" />)
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Demo Name' } })
    fireEvent.change(screen.getByLabelText('Order reference'), { target: { value: '12345' } })
    fireEvent.change(screen.getByLabelText('Confirmation email'), { target: { value: 'customer@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review statement' }))
    expect(mockFetch).not.toHaveBeenCalled()
    expect(screen.getByText('Demo Name')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm withdrawal' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('wd-demo'))
    expect(mockFetch).toHaveBeenCalledTimes(1)
  } finally { global.fetch = original }
})
test('links directly to the guest withdrawal function in both locales', () => {
  const { unmount } = render(<LocaleProvider locale="en"><Footer /></LocaleProvider>)
  expect(screen.getByRole('link', { name: 'Withdraw from the contract' })).toHaveAttribute('href','/en/returns#withdrawal')
  unmount()
  const bg = render(<LocaleProvider locale="bg"><Footer /></LocaleProvider>)
  expect(screen.getByRole('link', { name: 'Отказ от договора' })).toHaveAttribute('href','/returns#withdrawal')
  bg.unmount()
  const terms = render(<TermsPage params={{ locale: 'en' }} />)
  expect(screen.getByRole('link', { name: 'Withdraw from the contract here' })).toHaveAttribute('href','/en/returns#withdrawal')
  terms.unmount()
  render(<ReturnsPage params={{ locale: 'en' }} />)
  expect(screen.getByRole('heading', { name: 'Withdraw from the contract here' })).toBeVisible()
})
