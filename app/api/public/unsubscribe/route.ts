import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!
  return createClient(url, key, { auth: { persistSession: false } })
}

export async function POST(req: Request) {
  try {
    const { token } = await req.json()
    if (!token) return NextResponse.json({ error: 'token required' }, { status: 400 })

    const sb = supabaseAdmin()

    const { data: c, error } = await sb
      .from('customers')
      .select('id,restaurant_id,marketing_consent')
      .eq('unsubscribe_token', token)
      .maybeSingle()

    if (error || !c) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    await sb
      .from('customers')
      .update({
        marketing_consent: false,
        marketing_consent_at: new Date().toISOString(),
        marketing_consent_source: 'unsubscribe',
      })
      .eq('id', c.id)

    return NextResponse.json({ ok: true })
  } catch (e: any) {
    console.error(e)
    return NextResponse.json({ error: e?.message || 'Server error' }, { status: 500 })
  }
}
