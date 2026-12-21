import { Client } from '@notionhq/client'
import { getRequiredEnv } from '@/lib/stripe'

const NRA_ORDERS_DATABASE_ID = process.env.NOTION_NRA_ORDERS_DATABASE_ID || '425fce6ba1ba8074b257e280b4a9b0cc'
const STRIPE_ACCOUNT_ID = process.env.STRIPE_ACCOUNT_ID || 'acct_1Sp2eVRtiNmp7ZZ3'

interface NraOrder {
  orderNumber: string
  orderDate: string
  deliveryDate: string
  customerName: string
  email: string
  items: string
  subtotalExclVat: number
  discount: number
  vatRate: number
  vatAmount: number
  totalInclVat: number
  paymentMethod: string
  paymentMethodCode: number
  transactionReference?: string
  electronicDocumentNumber?: string
  electronicDocumentDate?: string
  status: string
  refundAmount?: number
  refundDate?: string
  refundMethod?: string
  nraShopNumber?: string
  currency: string
}

function notionClient() {
  return new Client({ auth: getRequiredEnv('NOTION_API_KEY') })
}

async function resolveDataSourceId(notion: Client, databaseId: string): Promise<string> {
  try {
    await notion.dataSources.retrieve({ data_source_id: databaseId })
    return databaseId
  } catch {
    const database = await notion.databases.retrieve({ database_id: databaseId })
    if ('data_sources' in database && database.data_sources?.[0]?.id) {
      return database.data_sources[0].id
    }
    return databaseId
  }
}

function extractText(prop: any): string {
  if (!prop) return ''
  if (prop.type === 'title') return prop.title?.[0]?.plain_text || ''
  if (prop.type === 'rich_text') return prop.rich_text?.[0]?.plain_text || ''
  if (prop.type === 'email') return prop.email || ''
  if (prop.type === 'select') return prop.select?.name || ''
  if (prop.type === 'status') return prop.status?.name || ''
  return ''
}

function extractNumber(prop: any): number {
  if (!prop || prop.type !== 'number') return 0
  return prop.number ?? 0
}

function extractDate(prop: any): string {
  if (!prop || prop.type !== 'date' || !prop.date?.start) return ''
  return prop.date.start.split('T')[0]
}

export async function fetchNraOrdersForMonth(year: number, month: number): Promise<NraOrder[]> {
  const notion = notionClient()
  const dataSourceId = await resolveDataSourceId(notion, NRA_ORDERS_DATABASE_ID)

  const start = new Date(year, month - 1, 1).toISOString().split('T')[0]
  const end = new Date(year, month, 0).toISOString().split('T')[0]

  const response = await notion.dataSources.query({
    data_source_id: dataSourceId,
    filter: {
      and: [
        { property: 'Delivery Date', date: { on_or_after: start } },
        { property: 'Delivery Date', date: { on_or_before: end } },
        { property: 'Status', status: { equals: 'Delivered' } },
      ],
    },
    page_size: 100,
  })

  return response.results.map((page: any) => {
    const props = page.properties
    return {
      orderNumber: extractText(props['Order Number']),
      orderDate: extractDate(props['Order Date']),
      deliveryDate: extractDate(props['Delivery Date']),
      customerName: extractText(props['Customer Name']),
      email: extractText(props['Email']),
      items: extractText(props['Items'] || props['Itmes']),
      subtotalExclVat: extractNumber(props['Subtotal excl. VAT']),
      discount: extractNumber(props['Discount']),
      vatRate: extractNumber(props['VAT Rate']),
      vatAmount: extractNumber(props['VAT Amount']),
      totalInclVat: extractNumber(props['Total incl. VAT']),
      paymentMethod: extractText(props['Payment Method']),
      paymentMethodCode: extractNumber(props['Payment Method Code']) || 4,
      transactionReference: extractText(props['Transaction Reference']),
      electronicDocumentNumber: extractText(props['Electronic Document Number']),
      electronicDocumentDate: extractDate(props['Electronic Document Date']),
      status: extractText(props['Status']),
      refundAmount: extractNumber(props['Refund Amount']),
      refundDate: extractDate(props['Refund Date']),
      refundMethod: extractText(props['Refund Method']),
      nraShopNumber: extractText(props['NRA Shop Number']),
      currency: extractText(props['Currency']) || 'EUR',
    }
  })
}

function escapeXml(str: string): string {
  if (!str) return ''
  const amp = String.fromCharCode(38) + 'amp;'
  const lt = String.fromCharCode(38) + 'lt;'
  const gt = String.fromCharCode(38) + 'gt;'
  const quot = String.fromCharCode(38) + 'quot;'
  const apos = String.fromCharCode(38) + 'apos;'
  return str
    .split(String.fromCharCode(38)).join(amp)
    .split('<').join(lt)
    .split('>').join(gt)
    .split('"').join(quot)
    .split("'").join(apos)
}

export function generateNraAuditXml(orders: NraOrder[], year: number, month: number, shopNumber: string): string {
  const now = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)

  const orderXml = orders.map((o, idx) => {
    const items = (o.items || '').split('\n').filter(Boolean).map((line) => {
      const parts = line.split('|').map(p => p.trim())
      const name = parts[0] || 'Product'
      const qty = parseFloat(parts[1]) || 1
      const unitPrice = parseFloat(parts[2]) || o.subtotalExclVat
      return `    <art>
      <art_name>${escapeXml(name)}</art_name>
      <art_quant>${qty}</art_quant>
      <art_price>${unitPrice.toFixed(2)}</art_price>
      <art_vat_rate>${o.vatRate}</art_vat_rate>
      <art_sum>${(qty * unitPrice).toFixed(2)}</art_sum>
      <art_vat>${((qty * unitPrice) * o.vatRate / 100).toFixed(2)}</art_vat>
    </art>`
    }).join('\n')

    return `  <order>
    <ord_n>${escapeXml(o.orderNumber || `ORD-${idx + 1}`)}</ord_n>
    <ord_d>${o.orderDate}</ord_d>
    <ord_total1>${o.subtotalExclVat.toFixed(2)}</ord_total1>
    <ord_disc>${o.discount.toFixed(2)}</ord_disc>
    <ord_vat>${o.vatAmount.toFixed(2)}</ord_vat>
    <ord_total2>${o.totalInclVat.toFixed(2)}</ord_total2>
    <paym>${o.paymentMethodCode}</paym>
    ${o.transactionReference ? `<trans_n>${escapeXml(o.transactionReference)}</trans_n>` : ''}
    ${o.electronicDocumentNumber ? `<doc_n>${escapeXml(o.electronicDocumentNumber)}</doc_n>` : ''}
    ${o.electronicDocumentDate ? `<doc_date>${o.electronicDocumentDate}</doc_date>` : ''}
${items}
  </order>`
  }).join('\n')

  return `<?xml version="1.0" encoding="windows-1251"?>
<audit>
  <!-- Stripe Account ID: ${escapeXml(STRIPE_ACCOUNT_ID)} -->
  <eik>208982100</eik>
  <e_shop_n>${escapeXml(shopNumber || 'RF0000000')}</e_shop_n>
  <domain_name>www.ampewear.com</domain_name>
  <e_shop_type>1</e_shop_type>
  <creation_date>${now}</creation_date>
  <mon>${month}</mon>
  <god>${year}</god>
${orderXml}
</audit>`
}

export async function generateMonthlyNraAudit(year: number, month: number): Promise<string> {
  const orders = await fetchNraOrdersForMonth(year, month)
  const shopNumber = orders[0]?.nraShopNumber || process.env.NRA_SHOP_NUMBER || 'RF0000000'
  return generateNraAuditXml(orders, year, month, shopNumber)
}
