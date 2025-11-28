import { supabase } from '@/lib/supabaseClient'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const dayOfWeek = searchParams.get('day_of_week')
  const restaurantId = searchParams.get('restaurant_id')

  if (!dayOfWeek || !restaurantId) {
    return NextResponse.json(
      { error: 'Missing parameters' },
      { status: 400 }
    )
  }

  try {
    const { data, error } = await supabase
      .from('time_slots')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .eq('day_of_week', dayOfWeek)
      .order('start_time')

    if (error) throw error

    return NextResponse.json(data)
  } catch (err) {
    console.error('API Error:', err)
    return NextResponse.json(
      { error: 'Failed to fetch time slots' },
      { status: 500 }
    )
  }
}
