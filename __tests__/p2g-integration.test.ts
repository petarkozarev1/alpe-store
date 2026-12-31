import { getP2GAttribution, getSubidFromRequest } from '@/lib/p2g/attribution'
import { buildP2GPostbackUrl, isP2GEligible } from '@/lib/p2g/reporter'
import { verifyNotionSignature } from '@/lib/p2g/notion-webhook'
import { createHmac } from 'crypto'

const order = {
  pageId: 'page-1', orderId: 'order-1', paymentMethod: 'cod' as const,
  paymentStatus: 'Paid' as const, affiliateId: 'VPL5EQ42', paidAmountCents: 4499,
  p2gReported: false, paidAt: '2026-08-01T00:00:00.000Z',
}

describe('P2G attribution', () => {
  it('captures a nonempty click subid and trims the saved cookie', () => {
    expect(getSubidFromRequest(new URLSearchParams('subid=click-123'))).toBe('click-123')
    expect(getSubidFromRequest(new URLSearchParams('source_id=old'))).toBeNull()
    expect(getP2GAttribution(' click-123 ')).toBe('click-123')
    expect(getP2GAttribution(' ')).toBeNull()
  })
})

describe('P2G paid-order reporting', () => {
  it('requires a paid order, positive amount, click id and not already reported', () => {
    expect(isP2GEligible(order)).toBe(true)
    expect(isP2GEligible({ ...order, paymentStatus: 'Cancelled' })).toBe(false)
    expect(isP2GEligible({ ...order, p2gReported: true })).toBe(false)
    expect(isP2GEligible({ ...order, affiliateId: '' })).toBe(false)
    expect(isP2GEligible({ ...order, paidAmountCents: 0 })).toBe(false)
  })

  it('sends sale event, click id, order id, amount and EUR', () => {
    const url = buildP2GPostbackUrl(order, 'https://example.test/postback')
    expect(url.searchParams.get('event')).toBe('sale')
    expect(url.searchParams.get('click_id')).toBe('VPL5EQ42')
    expect(url.searchParams.get('order_id')).toBe('order-1')
    expect(url.searchParams.get('amount')).toBe('44.99')
    expect(url.searchParams.get('currency')).toBe('EUR')
    expect(url.toString()).not.toContain('email')
    expect(url.toString()).not.toContain('name')
  })
})

describe('Notion webhook authentication', () => {
  it('checks the HMAC signature against the raw request body', async () => {
    const body = '{"type":"page.properties_updated"}'
    const token = 'secret'
    const signature = `sha256=${createHmac('sha256', token).update(body).digest('hex')}`
    expect(await verifyNotionSignature({ body, signature, verificationToken: token })).toBe(true)
    expect(await verifyNotionSignature({ body: `${body}x`, signature, verificationToken: token })).toBe(false)
  })
})
