import { applyPromo, getPricingSnapshot, isInSaleWindow, priceForPairs, saleBarMessage, singlePairPromoPrice, sofiaTimestamp, SALE_WINDOWS, SALE_DOUBLE_PRICE, REGULAR_DOUBLE_PRICE, SINGLE_PRICE } from '@/lib/sale'

/** November/December Sofia local time is UTC+2. */
function sofia(wallClock: string) {
  const date = new Date(wallClock + '+02:00')
  expect(sofiaTimestamp(date)).toBe(wallClock)
  return date
}

const nov15 = sofia('2025-11-15T12:00:00')
const dec1 = sofia('2025-12-01T00:00:00')
const dec26 = sofia('2025-12-26T23:59:59')
const dec27 = sofia('2025-12-27T00:00:00')

describe('Sofia sale windows (disabled for 2026 by production configuration)', () => {
  it('retains the configured promo prices and codes for future campaigns', () => {
    expect(SINGLE_PRICE).toBe(59.99)
    expect(REGULAR_DOUBLE_PRICE).toBe(119.98)
    expect(SALE_DOUBLE_PRICE).toBe(89.99)
    expect(SALE_WINDOWS.map(w => w.promo.code)).toEqual(['BLACK15', 'XMAS15'])
    expect(singlePairPromoPrice(15)).toBe(50.99)
  })

  it('prices both 2026 holiday periods at regular rates and rejects expired codes', () => {
    for (const date of ['2026-11-15T12:00:00', '2026-12-01T00:00:00', '2026-12-26T23:59:59', '2026-12-31T12:00:00']) {
      const now = sofia(date)
      expect(getPricingSnapshot(now)).toMatchObject({ saleId: null, promo: null, single: 59.99, double: 119.98 })
      expect(applyPromo(59.99, 'BLACK15', { pairs: 1, now }).reason).toBe('inactive')
      expect(applyPromo(59.99, 'XMAS15', { pairs: 1, now }).reason).toBe('inactive')
    }
  })

  it('tests the stored Black November window without reactivating it', () => {
    const pricing = getPricingSnapshot(nov15)
    expect(pricing).toMatchObject({ saleId: 'black-november', single: 50.99, double: 89.99, promo: { code: '', percent: 15 } })
    expect(priceForPairs(1, nov15)).toBe(50.99)
    expect(priceForPairs(2, nov15)).toBe(89.99)
    expect(saleBarMessage(pricing, 'en')).toBe('Free delivery on 2 or more pairs')
    expect(applyPromo(89.99, 'BLACK15', { pairs: 2, now: nov15 }).reason).toBe('single-only')
    expect(applyPromo(59.99, 'XMAS15', { pairs: 1, now: nov15 }).reason).toBe('inactive')
  })
  it('uses the stored Christmas window with inclusive start and exclusive end', () => {
    const window = SALE_WINDOWS.find(w => w.id === 'christmas')!
    expect(isInSaleWindow(dec1, window)).toBe(true)
    expect(isInSaleWindow(dec26, window)).toBe(true)
    expect(isInSaleWindow(dec27, window)).toBe(false)
    expect(getPricingSnapshot(dec1)).toMatchObject({ saleId: 'christmas', double: 89.99, promo: { code: '', percent: 15 } })
    expect(priceForPairs(2, dec26)).toBe(89.99)
    expect(applyPromo(59.99, 'XMAS15', { pairs: 1, now: dec1 })).toMatchObject({ code: 'XMAS15', amount: 9, reason: null })
    expect(applyPromo(59.99, 'BLACK15', { pairs: 1, now: dec1 }).reason).toBe('inactive')
    expect(applyPromo(89.99, 'XMAS15', { pairs: 2, now: dec1 }).reason).toBe('single-only')
    expect(getPricingSnapshot(dec27)).toMatchObject({ saleId: null, promo: null, single: 59.99, double: 119.98 })
    expect(priceForPairs(3, dec27)).toBe(179.97)
  })
})

describe('influencer codes are single-pair and year-round', () => {
  const today = sofia('2026-12-31T12:00:00')
  it('takes 10% off one pair on a regular day', () => {
    for (const code of ['ALETEA10', 'ILIYANA10', 'KALOYAN10']) {
      expect(applyPromo(59.99, code, { pairs: 1, now: today })).toMatchObject({ code, percent: 10, amount: 6, reason: null })
    }
  })
  it('rejects a two-pair order both during a stored sale and during regular pricing', () => {
    for (const now of [nov15, today]) {
      for (const code of ['ALETEA10', 'ILIYANA10', 'KALOYAN10']) {
        expect(applyPromo(priceForPairs(2, now), code, { pairs: 2, now })).toMatchObject({ code: '', percent: 0, amount: 0, reason: 'single-only' })
      }
    }
  })
})
