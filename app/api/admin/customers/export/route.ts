import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!
  return createClient(url, key, { auth: { persistSession: false } })
}

function getBearer(req: Request) {
  const h = req.headers.get('authorization') || ''
  const m = h.match(/^Bearer\s+(.+)$/i)
  return m ? m[1] : null
}

function csvEscape(v: any) {
  const s = String(v ?? '')
  if (/[,"\n]/.test(s)) return `"${s.replaceAll('"', '""')}"`
  return s
}

export async function GET(req: Request) {
  try {
    const token = getBearer(req)
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const sb = supabaseAdmin()
    const { data: userRes, error: userErr } = await sb.auth.getUser(token)
    if (userErr || !userRes?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const userId = userRes.user.id

    const { searchParams } = new URL(req.url)
    const restaurantId = searchParams.get('restaurantId') || ''
    const onlyConsented = searchParams.get('onlyConsented') !== '0'
    const tag = searchParams.get('tag') || ''

    if (!restaurantId) return NextResponse.json({ error: 'restaurantId required' }, { status: 400 })

    // membership check
    const { data: member } = await sb
      .from('restaurant_members')
      .select('role')
      .eq('restaurant_id', restaurantId)
      .eq('user_id', userId)
      .maybeSingle()

    if (!member) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    let q = sb
      .from('customers')
      .select('name,phone,email,birthday,tags,marketing_consent,marketing_consent_at,created_at')
      .eq('restaurant_id', restaurantId)

    if (onlyConsented) q = q.eq('marketing_consent', true)
    if (tag) q = q.filter('tags', 'cs', `{${tag}}`)

    const { data, error } = await q.order('name', { ascending: true }).limit(20000)
    if (error) return NextResponse.json({ error: 'Export failed' }, { status: 500 })

    const rows = data || []
    const header = ['name', 'phone', 'email', 'birthday', 'tags', 'marketing_consent', 'marketing_consent_at', 'created_at']
    const lines = [header.join(',')]

    for (const r of rows as any[]) {
      lines.push(
        [
          csvEscape(r.name),
          csvEscape(r.phone),
          csvEscape(r.email),
          csvEscape(r.birthday),
          csvEscape((r.tags || []).join('|')),
          csvEscape(r.marketing_consent ? '1' : '0'),
          csvEscape(r.marketing_consent_at),
          csvEscape(r.created_at),
        ].join(',')
      )
    }

    const csv = lines.join('\n')
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="customers_${restaurantId}.csv"`,
      },
    })
  } catch (e: any) {
    console.error(e)
    return NextResponse.json({ error: e?.message || 'Server error' }, { status: 500 })
  }
}
