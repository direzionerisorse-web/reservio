import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
)

// puoi settare tu questo limite
const MAX_CAPACITY = 240

export async function GET() {
  try {
    const today = new Date().toISOString().split('T')[0]

    const { data, error } = await supabase
      .from('reservations')
      .select('guests, status, date')
      .eq('date', today)
      .in('status', ['CONFIRMED', 'SEATED', 'CHECKIN'])

    if (error) {
      return NextResponse.json({ globalLoad: 0 })
    }

    const totalGuests = data.reduce((s, r) => s + (r.guests || 0), 0)

    const globalLoad = Math.min(100, Math.round((totalGuests / MAX_CAPACITY) * 100))

    return NextResponse.json({ globalLoad })
  } catch (err) {
    return NextResponse.json({ globalLoad: 0 })
  }
}
