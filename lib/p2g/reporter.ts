import type { P2GOrder } from './types'

export function buildP2GPostbackUrl(order: P2GOrder, postbackBaseUrl: string) {
  const url = new URL(postbackBaseUrl)
  const amount = (order.paidAmountCents / 100).toFixed(2)

  url.searchParams.set('event', 'sale')
  url.searchParams.set('click_id', order.affiliateId ?? '')
  url.searchParams.set('order_id', order.orderId)
  url.searchParams.set('amount', amount)
  url.searchParams.set('currency', 'EUR')

  return url
}

/** Eligible for reporting once paid, has a click_id, and not yet reported. */
export function isP2GEligible(order: P2GOrder) {
  return order.paymentStatus === 'Paid' &&
    Boolean(order.affiliateId) &&
    order.paidAmountCents > 0 &&
    !order.p2gReported
}
