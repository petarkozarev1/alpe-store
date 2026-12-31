/** @jest-environment node */
import { parseWithdrawal, receiptText } from '@/lib/withdrawal'
import { POST } from '@/app/api/withdrawal/route'
const send = jest.fn()
jest.mock('resend', () => ({ Resend: jest.fn().mockImplementation(() => ({ emails: { send } })) }))
const input = { name: 'Test Customer', orderRef: 'cod-123456789-ABCD', email: 'test@example.com', locale: 'bg', reason: '', website: '' }
const req = (body: unknown, origin = 'https://www.ampewear.com') => new Request('https://www.ampewear.com/api/withdrawal', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body) })
beforeEach(() => {
  jest.clearAllMocks()
  process.env.RESEND_API_KEY = 'test'
  delete process.env.WITHDRAWAL_ALERT_EMAIL
  send.mockResolvedValue({ data: { id: 'test-receipt' }, error: null })
})
test('accepts a withdrawal with no stated reason', () => {
  expect(parseWithdrawal(input)).toMatchObject({ name: input.name, email: input.email, orderRef: input.orderRef, reason: '' })
})
test('rejects empty order reference, invalid email, bot field, or invalid locale', () => {
  expect(parseWithdrawal({ ...input, orderRef: '' })).toBeNull()
  expect(parseWithdrawal({ ...input, email: 'invalid' })).toBeNull()
  expect(parseWithdrawal({ ...input, website: 'bot' })).toBeNull()
  expect(parseWithdrawal({ ...input, locale: 'unknown' })).toBeNull()
})
test('records the actual submission timestamp and complete statement in the receipt', () => {
  const data = parseWithdrawal(input)!
  const text = receiptText(data, 'withdrawal-test', '2026-12-31T14:00:00.000Z')
  expect(text).toContain(data.name)
  expect(text).toContain(data.orderRef)
  expect(text).toContain(data.email)
  expect(text).toContain('2026-12-31T14:00:00.000Z')
  expect(text).toContain('withdrawal-test')
})
test('acknowledges by email and records a copy in the returns inbox, never refunds', async () => {
  const result = await POST(req(input))
  expect(result.status).toBe(200)
  expect(await result.json()).toMatchObject({ ok: true, requestId: expect.any(String), receivedAt: expect.any(String) })
  expect(send).toHaveBeenCalledTimes(1)
  expect(send.mock.calls[0][0]).toMatchObject({ to: input.email, bcc: 'returns@ampewear.com', text: expect.stringContaining(input.orderRef) })
})
test('does not claim confirmation if the provider refuses the email', async () => {
  send.mockResolvedValue({ data: null, error: { name: 'validation_error' } })
  expect((await POST(req(input))).status).toBe(503)
})
test('rejects invalid input and cross-site browser submissions without sending', async () => {
  expect((await POST(req({ ...input, email: 'bad' }))).status).toBe(400)
  expect((await POST(req(input, 'https://other.invalid'))).status).toBe(403)
  expect(send).not.toHaveBeenCalled()
})
test('optional owner alert contains no customer name, email or free-text reason', async () => {
  process.env.WITHDRAWAL_ALERT_EMAIL = 'owner@example.com'
  await POST(req({ ...input, reason: 'sensitive detail' }))
  expect(send).toHaveBeenCalledTimes(2)
  const alert = send.mock.calls[1][0]
  expect(alert.to).toBe('owner@example.com')
  expect(alert.text).toContain(input.orderRef)
  expect(alert.text).not.toContain(input.name)
  expect(alert.text).not.toContain(input.email)
  expect(alert.text).not.toContain('sensitive detail')
})