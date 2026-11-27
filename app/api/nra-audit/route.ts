import { NextRequest, NextResponse } from 'next/server'
import { generateMonthlyNraAudit } from '@/lib/nra-audit'

export const dynamic = 'force-dynamic'

function unauthorized() {
  return new NextResponse('Unauthorized', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="AMPÉ NRA Audit"',
    },
  })
}

export async function GET(req: NextRequest) {
  const secret = process.env.NRA_AUDIT_SECRET
  if (!secret) return unauthorized()

  const auth = req.headers.get('authorization')
  if (!auth || !auth.startsWith('Basic ')) return unauthorized()

  const encoded = auth.slice(6)
  let decoded = ''
  try {
    decoded = Buffer.from(encoded, 'base64').toString('utf8')
  } catch {
    return unauthorized()
  }

  const [user, pass] = decoded.split(':')
  if (user !== 'nra' || pass !== secret) return unauthorized()

  const yearParam = req.nextUrl.searchParams.get('year')
  const monthParam = req.nextUrl.searchParams.get('month')

  const now = new Date()
  const year = yearParam ? parseInt(yearParam, 10) : now.getFullYear()
  const month = monthParam ? parseInt(monthParam, 10) : now.getMonth() + 1

  if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
    return NextResponse.json({ error: 'Invalid year or month' }, { status: 400 })
  }

  try {
    const xml = await generateMonthlyNraAudit(year, month)
    const filename = `nra-audit-${year}-${String(month).padStart(2, '0')}.xml`

    return new NextResponse(xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=windows-1251',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate audit file'
    console.error('[NRA_AUDIT]', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
