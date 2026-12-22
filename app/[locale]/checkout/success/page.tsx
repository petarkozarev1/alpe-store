import Link from 'next/link'
import { localizedNoIndexMetadata } from '@/lib/seo'
import PurchasePixelFire from '@/components/analytics/PurchasePixelFire'
import { getStripe } from '@/lib/stripe'
import { verifyCodOrder } from '@/lib/cod-signature'
import { isLocale } from '@/lib/i18n/config'
import { notFound } from 'next/navigation'
import { localizeContent } from '@/components/i18n/LocalizedContent'

export function generateMetadata({ params }: { params: { locale: string } }) {
  return localizedNoIndexMetadata(params.locale, 'Поръчката е приета')
}

async function getPaidSession(sessionId: string) {
  try {
    const stripe = getStripe()
    const session = await stripe.checkout.sessions.retrieve(sessionId)
    return session.payment_status === 'paid' ? session : null
  } catch (err) {
    console.error('Stripe success lookup error:', err)
    return null
  }
}

export default async function CheckoutSuccessPage({
  searchParams,
  params,
}: {
  params: { locale: string }
  searchParams: Promise<{ session_id?: string; cod?: string; order?: string; value?: string; sig?: string }>
}) {
  if (!isLocale(params.locale)) notFound()
  const { session_id, cod, order, value, sig } = await searchParams

  const isCod = cod === '1'
  let pixelValue = 0
  let pixelOrderId = isCod ? (order ?? '') : (session_id ?? '')
  let displayOrderId = ''

  if (isCod) {
    // Only fire the COD Purchase if the order+value carry a valid server signature — never trust
    // raw URL params. If the signature is missing/invalid, pixelValue stays 0 and the pixel won't fire.
    if (order && value && sig && verifyCodOrder(order, value, sig)) {
      pixelValue = Number(value)
      pixelOrderId = order
      displayOrderId = order
    } else if (order) {
      displayOrderId = order
    }
  } else if (session_id) {
    const session = await getPaidSession(session_id)
    if (session) {
      pixelValue = (session.amount_total ?? 0) / 100
      pixelOrderId = session.id ?? session_id
      displayOrderId = session.id ?? session_id
    } else {
      displayOrderId = session_id
    }
  }

  return localizeContent(params.locale, (
    <main className="bg-parchment min-h-screen flex items-center justify-center px-6">
      <PurchasePixelFire value={pixelValue} currency="EUR" orderId={pixelOrderId} />
      <div className="flex flex-col items-center text-center gap-6 max-w-md">
        <div className="w-20 h-20 rounded-full bg-linen flex items-center justify-center">
          <span className="text-gold text-4xl">✓</span>
        </div>
        <h1 className="font-serif text-4xl font-bold text-onyx">Поръчката е приета!</h1>
        {displayOrderId && (
          <p className="font-sans text-sm text-stone">
            Номер на поръчка: <span className="font-semibold text-onyx">{displayOrderId}</span>
          </p>
        )}
        <p className="font-sans text-base text-stone leading-relaxed">
          {isCod
            ? 'Благодарим ти. Изпратихме ти имейл с потвърждение. Ще се свържем с теб за детайли по доставката — плащаш в брой при получаване.'
            : 'Благодарим ти. Ще получиш имейл с потвърждение и информация за доставката.'}
        </p>
        <Link
          href="/shop"
          className="mt-4 bg-onyx text-linen px-8 py-4 rounded-xl font-sans font-semibold hover:bg-iron transition-colors"
        >
          Обратно към магазина
        </Link>
      </div>
    </main>
  ))
}
