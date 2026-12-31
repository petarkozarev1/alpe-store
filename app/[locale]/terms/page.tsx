import { notFound } from 'next/navigation'
import { isLocale } from '@/lib/i18n/config'
import { localizeContent } from '@/components/i18n/LocalizedContent'
import { createLocalizedPageMetadata } from '@/lib/seo'
import SellerDetails from '@/components/legal/SellerDetails'
import { EMAILS } from '@/lib/brand'

export function generateMetadata({ params }: { params: { locale: string } }) {
  return createLocalizedPageMetadata(params.locale, {
    title: 'Общи условия',
    description: 'Общи условия за ползване на AMPÉ. Поръчки, доставка и връщане.',
    path: '/terms',
  })
}

export default function TermsPage({ params }: { params: { locale: string } }) {
  if (!isLocale(params.locale)) notFound()
  return localizeContent(params.locale, (
    <main className="bg-parchment text-iron min-h-screen">
      <section className="max-w-content mx-auto px-6 md:px-10 pt-32 pb-20">
        <span className="font-sans text-xs uppercase tracking-widest text-stone">Правна информация</span>
        <h1 className="font-serif text-4xl md:text-5xl text-iron mt-4 mb-6 leading-tight">
          Общи условия
        </h1>
        <p className="font-sans text-xs text-stone/60 mb-8">Последна актуализация: ноември 2026</p>
        <SellerDetails locale={params.locale} />

        <div className="max-w-2xl flex flex-col gap-10 font-sans text-sm text-stone leading-relaxed">
          <section>
            <h2 className="font-serif text-xl text-iron mb-3">1. Поръчки</h2>
            <p>Поръчките се считат за потвърдени след получаване на имейл от наша страна. Запазваме правото да откажем поръчка при изчерпана наличност или техническа грешка в цената.</p>
          </section>

          <section>
            <h2 className="font-serif text-xl text-iron mb-3">2. Цени и плащане</h2>
            <p>Всички цени са в евро. Цените са крайни. Плащанията се приемат с карта (Visa, Mastercard) или наложен платеж. Данните ви са защитени от Stripe — ние нямаме достъп до данните на картата ви.</p>
            <p className="mt-3">Предлагаме плащане с карта (чрез Stripe) и плащане в брой при доставка (наложен платеж). При наложен платеж се начислява такса за услугата в размер на 1,00 €, видима в обобщението на поръчката преди потвърждение. Правото на отказ в рамките на 14 дни и правата по Закона за защита на потребителите важат независимо от избрания начин на плащане.</p>
          </section>

          <section>
            <h2 className="font-serif text-xl text-iron mb-3">3. Доставка</h2>
            <p>Доставяме в рамките на 1–3 работни дни в България. Безплатна доставка за 2 или повече чифта. Един чифт се доставя срещу такса от €4.99.</p>
          </section>

          <section>
            <h2 className="font-serif text-xl text-iron mb-3">4. Връщане и замяна</h2>
            <p>Имате право да се откажете от договора в срок от <strong>14 календарни дни</strong> от получаване на продукта, без да посочвате причина — съгласно чл. 50 от Закона за защита на потребителите и Директива 2011/83/ЕС. За упражняване на правото на отказ се свържете с нас на {EMAILS.hello} с номера на поръчката си. Продуктът трябва да е в оригинална опаковка и без видими повреди. Пратката се връща с куриера, с който е доставена — Спиди, Еконт или Pigeon. Разходите за обратна доставка са за наша сметка.</p>
            <p className="mt-3">{params.locale === 'en' ? 'You may also exercise your right of withdrawal using the online function: ' : 'Можете да упражните правото си на отказ и чрез онлайн функцията: '}<a href="/returns#withdrawal" className="text-iron underline underline-offset-4">{params.locale === 'en' ? 'Withdraw from the contract here' : 'Откажете се от договора тук'}</a>{params.locale === 'en' ? '. We will acknowledge receipt by email without undue delay, no later than the end of the working day, including your statement and submission date and time.' : '. Ще потвърдим получаването на изявлението по имейл без неоправдано забавяне, най-късно до края на работния ден, като посочим съдържанието и датата и часа на подаване.'}</p>
          </section>

          <section>
            <h2 className="font-serif text-xl text-iron mb-3">5. Права по Закона за защита на потребителите</h2>
            <p>Правата ви по Закона за защита на потребителите при несъответствие на стоката остават в сила. Те не покриват нормално износване или механични повреди, причинени от потребителя.</p>
          </section>

          <section>
            <h2 className="font-serif text-xl text-iron mb-3">6. Отговорност</h2>
            <p>Очилата AMPÉ са сертифицирани аксесоари за намаляване на излагането на синя светлина. Не са медицинско изделие и не заместват медицинска консултация.</p>
          </section>

          <section>
            <h2 className="font-serif text-xl text-iron mb-3">7. Приложимо право</h2>
            <p>Тези общи условия се уреждат от българското право. Всички спорове се отнасят до компетентния български съд. Като потребител в ЕС вие запазвате всички права, предоставени от законодателството на вашата страна.</p>
          </section>

          <section>
            <h2 className="font-serif text-xl text-iron mb-3">8. Контакт</h2>
            <p>За въпроси: <a href={`mailto:${EMAILS.hello}`} className="text-iron hover:text-gold transition-colors underline underline-offset-4 decoration-gold/50">{EMAILS.hello}</a></p>
          </section>
        </div>
      </section>
    </main>
  ))
}
