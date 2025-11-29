import { supabase } from '@/lib/supabaseClient'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  try {
    console.log('🔍 Fetching reservations...')
    
    const { data, error } = await supabase
      .from('reservations')
      .select('*')
      .order('date', { ascending: false })

    console.log('📊 Data returned:', data?.length || 0, 'records')
    if (error) console.log('❌ Error:', error)

    if (error) throw error

    return NextResponse.json(data)
  } catch (err) {
    console.error('API Error:', err)
    return NextResponse.json(
      { error: 'Failed to fetch reservations', details: String(err) },
      { status: 500 }
    )
  }
}
