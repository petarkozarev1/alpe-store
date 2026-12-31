import { NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { Resend } from 'resend'
import { BRAND_NAME, EMAILS, SITE_URL } from '@/lib/brand'
import { parseWithdrawal, receiptText } from '@/lib/withdrawal'

export const runtime = 'nodejs'

// Best-effort per-instance abuse limit. Set a durable platform rate limit before production.
const limits = new Map<string, { count: number; until: number }>()
function allowed(req: Request) {
  const ip = req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (!ip) return true
  const now = Date.now()
  if (limits.size > 1000) limits.forEach((v, k) => { if (v.until <= now) limits.delete(k) })
  if (limits.size > 5000 && !limits.has(ip)) return false
  let entry = limits.get(ip)
  if (!entry || entry.until <= now) { entry = { count: 0, until: now + 600000 }; limits.set(ip, entry) }
  return ++entry.count <= 20
}

export async function POST(req: Request) {
  // Standard same-origin UI; no cross-origin browser clients.
  const origin = req.headers.get('origin')
  const origins = new Set([new URL(req.url).origin, new URL(SITE_URL).origin, 'https://ampewear.com'])
  if (origin && !origins.has(origin)) return NextResponse.json({ error: 'origin' }, { status: 403 })
  if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return NextResponse.json({ error: 'content-type' }, { status: 415 })
  if (!allowed(req)) return NextResponse.json({ error: 'rate' }, { status: 429 })
  let raw: string
  try { raw = await req.text() } catch { return NextResponse.json({ error: 'invalid' }, { status: 400 }) }
  if (raw.length > 8192) return NextResponse.json({ error: 'size' }, { status: 413 })
  let input: unknown
  try { input = JSON.parse(raw) } catch { return NextResponse.json({ error: 'invalid' }, { status: 400 }) }
  const data = parseWithdrawal(input)
  if (!data) return NextResponse.json({ error: 'invalid' }, { status: 400 })
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return NextResponse.json({ error: 'unavailable' }, { status: 503 })

  // The actual server receipt time, not the browser clock. The company receives a
  // durable copy of the exact consumer statement and acknowledgement via BCC.
  const receivedAt = new Date().toISOString()
  const requestId = 'wd-' + randomUUID()
  const resend = new Resend(apiKey)
  const from = BRAND_NAME + ' <' + EMAILS.hello + '>'
  try {
    const { error, data: result } = await resend.emails.send({
      from,
      to: data.email,
      bcc: EMAILS.returns,
      replyTo: EMAILS.returns,
      subject: data.locale === 'en' ? 'AMPÉ withdrawal request received' : 'AMPÉ – получено изявление за отказ',
      text: receiptText(data, requestId, receivedAt),
    }, { idempotencyKey: requestId })
    if (error || !result?.id) throw new Error('receipt not accepted')
  } catch {
    console.error('[WITHDRAWAL] Receipt not accepted by provider', requestId)
    return NextResponse.json({ error: 'unavailable' }, { status: 503 })
  }

  // Optional redacted operational alert to an owner-controlled mailbox. It is
  // independent of the customer acknowledgment; never share customer email,
  // full name or free-text reason with this secondary channel.
  const alertTo = process.env.WITHDRAWAL_ALERT_EMAIL?.trim()
  if (alertTo && alertTo.toLowerCase() !== EMAILS.returns) {
    try {
      const alert = await resend.emails.send({
        from, to: alertTo,
        subject: 'AMPÉ | WITHDRAWAL_REQUEST',
        text: ['event=withdrawal_requested', 'request_id=' + requestId, 'order_ref=' + data.orderRef, 'received_at=' + receivedAt, 'Review the returns inbox; no refund has been issued.'].join('\n'),
      }, { idempotencyKey: requestId + '-owner' })
      if (alert.error) throw new Error('owner alert not accepted')
    } catch { console.warn('[WITHDRAWAL] Secondary alert failed', requestId) }
  }
  return NextResponse.json({ ok: true, requestId, receivedAt })
}