'use client'

import { useState, type FormEvent } from 'react'
import type { Locale } from '@/lib/i18n/config'
import { EMAILS } from '@/lib/brand'

const translations = {
  bg: {
    title: 'Откажете се от договора тук', intro: 'Можете да упражните правото си на отказ онлайн без да посочвате причина.',
    name: 'Име и фамилия', order: 'Номер на поръчката', email: 'Имейл за потвърждение', reason: 'Причина (по желание)',
    review: 'Преглед на изявлението', statement: 'Отказвам се от договора за посочената поръчка.',
    edit: 'Редактиране', confirm: 'Потвърждавам отказа', sending: 'Изпращане…',
    done: 'Получихме изявлението Ви. Изпратихме потвърждение по имейл.', ref: 'Номер на заявката',
    failed: 'Не успяхме да потвърдим получаването. Опитайте отново или изпратете изявлението си на',
    privacy: 'Данните ще бъдат използвани за обработка на отказа. Това не е заявка за автоматично възстановяване на сумата.',
  },
  en: {
    title: 'Withdraw from the contract here', intro: 'You can exercise your right of withdrawal online without giving a reason.',
    name: 'Full name', order: 'Order reference', email: 'Confirmation email', reason: 'Reason (optional)',
    review: 'Review statement', statement: 'I withdraw from the contract for the stated order.',
    edit: 'Edit', confirm: 'Confirm withdrawal', sending: 'Submitting…',
    done: 'We have received your statement and sent an acknowledgment by email.', ref: 'Request reference',
    failed: 'We could not confirm receipt. Try again or send your statement to',
    privacy: 'Your details will be used to process the withdrawal. This does not automatically issue a refund.',
  },
} as const

export default function WithdrawalForm({ locale }: { locale: Locale }) {
  const c = translations[locale]
  const [values, setValues] = useState({ name: '', orderRef: '', email: '', reason: '', website: '' })
  const [review, setReview] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  const [receipt, setReceipt] = useState<{ requestId: string; receivedAt: string } | null>(null)
  const field = (key: keyof typeof values, value: string) => setValues(prev => ({ ...prev, [key]: value }))
  const openReview = (e: FormEvent) => { e.preventDefault(); setError(false); setReview(true) }

  async function submit() {
    if (pending || receipt) return
    setPending(true); setError(false)
    try {
      const res = await fetch('/api/withdrawal', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, locale }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok || !data.requestId || !data.receivedAt) throw new Error()
      setReceipt({ requestId: data.requestId, receivedAt: data.receivedAt })
    } catch { setError(true) } finally { setPending(false) }
  }

  const inputStyle = 'w-full rounded-lg border border-stone/50 bg-parchment px-3 py-2 text-sm text-iron focus:outline-none focus:ring-2 focus:ring-iron'
  return (
    <section id="withdrawal" className="scroll-mt-32 max-w-xl border-t border-stone/30 pt-6 mb-12 font-sans text-sm text-iron" aria-labelledby="withdrawal-title">
      <h2 id="withdrawal-title" className="font-serif text-xl text-iron mb-2">{c.title}</h2>
      <p className="text-stone leading-relaxed mb-5">{c.intro}</p>
      {receipt ? <div role="status" className="rounded-xl border border-stone/30 p-4">
        <p>{c.done}</p><p className="mt-2">{c.ref}: {receipt.requestId}</p>
        <time dateTime={receipt.receivedAt}>{new Date(receipt.receivedAt).toLocaleString(locale === 'bg' ? 'bg-BG' : 'en-GB', { timeZone: 'Europe/Sofia' })}</time>
      </div> : !review ? <form onSubmit={openReview} className="grid gap-3">
        <label className="grid gap-1">{c.name}<input className={inputStyle} value={values.name} onChange={e => field('name', e.target.value)} autoComplete="name" required maxLength={120}/></label>
        <label className="grid gap-1">{c.order}<input className={inputStyle} value={values.orderRef} onChange={e => field('orderRef', e.target.value)} required maxLength={160}/></label>
        <label className="grid gap-1">{c.email}<input className={inputStyle} value={values.email} onChange={e => field('email', e.target.value)} type="email" autoComplete="email" required maxLength={254}/></label>
        <label className="grid gap-1">{c.reason}<textarea className={inputStyle} value={values.reason} onChange={e => field('reason', e.target.value)} rows={2} maxLength={2000}/></label>
        <input type="text" name="website" value={values.website} onChange={e => field('website', e.target.value)} tabIndex={-1} aria-hidden="true" autoComplete="off" className="hidden" />
        <p className="text-stone text-xs">{c.privacy}</p>
        <button type="submit" className="justify-self-start rounded-lg border border-iron px-4 py-2 hover:bg-sand">{c.review}</button>
      </form> : <div className="grid gap-3">
        <p className="font-medium">{c.statement}</p>
        <dl className="grid gap-2 break-words border border-stone/30 rounded-lg p-4">
          {[ [c.name, values.name], [c.order, values.orderRef], [c.email, values.email], ...(values.reason ? [[c.reason, values.reason]] : []) ].map(([label, value]) => <div key={label}><dt className="text-stone text-xs">{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={pending} onClick={() => {setReview(false); setError(false)}} className="rounded-lg border border-iron px-4 py-2">{c.edit}</button>
          <button type="button" disabled={pending} onClick={submit} className="rounded-lg bg-iron text-linen px-4 py-2 disabled:opacity-60">{pending ? c.sending : c.confirm}</button>
        </div>
      </div>}
      {error && <p role="alert" className="mt-3 text-iron">{c.failed} <a className="underline" href={'mailto:' + EMAILS.returns}>{EMAILS.returns}</a>.</p>}
    </section>
  )
}