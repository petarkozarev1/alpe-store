import type { Locale } from '@/lib/i18n/config'
import { BRAND_NAME } from '@/lib/brand'

export type Withdrawal = { locale: Locale; name: string; orderRef: string; email: string; reason: string }

const singleLine = (v: unknown, max: number) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max && !/[\u0000-\u001f\u007f]/.test(v) ? v.trim() : null

export function parseWithdrawal(value: unknown): Withdrawal | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const p = value as Record<string, unknown>
  const name = singleLine(p.name, 120)
  const orderRef = singleLine(p.orderRef, 160)
  const email = singleLine(p.email, 254)
  const reason = typeof p.reason === 'string' ? p.reason.trim() : p.reason === undefined ? '' : null
  if (!name || !orderRef || !email || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)
    || reason === null || reason.length > 2000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(reason)
    || (p.website !== undefined && p.website !== '') || (p.locale !== 'bg' && p.locale !== 'en')) return null
  return { locale: p.locale, name, orderRef, email, reason }
}

export function receiptText(d: Withdrawal, id: string, receivedAt: string) {
  const local = new Intl.DateTimeFormat(d.locale === 'bg' ? 'bg-BG' : 'en-GB', {
    dateStyle: 'full', timeStyle: 'long', timeZone: 'Europe/Sofia',
  }).format(new Date(receivedAt))
  const en = d.locale === 'en'
  return [
    en ? 'We confirm receipt of your online withdrawal request.' : 'Потвърждаваме получаването на Вашето онлайн изявление за отказ от договора.',
    en ? 'Statement: I withdraw from the contract for the order identified below.' : 'Изявление: Отказвам се от договора за посочената по-долу поръчка.',
    (en ? 'Request reference: ' : 'Номер на заявката: ') + id,
    (en ? 'Date and time of submission: ' : 'Дата и час на подаване: ') + local + ' (' + receivedAt + ')',
    (en ? 'Name: ' : 'Име: ') + d.name,
    (en ? 'Order reference: ' : 'Номер на поръчката: ') + d.orderRef,
    (en ? 'Confirmation email: ' : 'Имейл за потвърждение: ') + d.email,
    ...(d.reason ? [(en ? 'Optional reason: ' : 'Причина (по желание): ') + d.reason] : []),
    '',
    en ? 'This confirms receipt, not completion of the return or refund. We will contact you about the next steps.' : 'Това е потвърждение за получаването на изявлението, а не потвърждение за завършено връщане или възстановяване на сумата. Ще се свържем с Вас за следващите стъпки.',
    BRAND_NAME,
  ].join('\n')
}