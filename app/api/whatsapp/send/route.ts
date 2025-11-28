import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabaseClient'

export async function POST(req: Request) {
  try {
    const body = await req.json()

    const {
      reservation_id = null,
      customer_phone,
      message_body,
      template_name = null,
    } = body

    if (!customer_phone || !message_body) {
      return NextResponse.json(
        { error: 'customer_phone e message_body sono obbligatori' },
        { status: 400 }
      )
    }

    // Inserimento nella tabella WHATSAPP (mock send)
    const { data, error } = await supabase
      .from('messages_whatsapp')
      .insert({
        reservation_id,
        customer_phone,
        direction: 'outbound',
        status: 'sent', // mock: simuliamo invio riuscito
        message_type: template_name ? 'template' : 'text',
        message_body,
        template_name,
        meta_message_id: null
      })
      .select()
      .single()

    if (error) {
      console.error('Supabase insert error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      message: 'Mock WhatsApp sent correctly',
      data,
    })
  } catch (err: any) {
    console.error('API Error:', err)
    return NextResponse.json(
      { error: 'Unexpected error', detail: err.message },
      { status: 500 }
    )
  }
}
