import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabaseClient'

// GET /api/areas - Prendi tutte le aree
export async function GET() {
  try {
    const { data, error } = await supabase
      .from('restaurant_areas')
      .select('*')
      .order('name')

    if (error) throw error

    return NextResponse.json({ areas: data || [], error: null })
  } catch (error) {
    console.error('Errore GET aree:', error)
    return NextResponse.json({ error: 'Errore server' }, { status: 500 })
  }
}

// POST /api/areas - Crea nuova area E popola tavoli automaticamente
export async function POST(req: NextRequest) {
  try {
    const { name, max_tables } = await req.json()

    // Validazione
    if (!name || !max_tables) {
      return NextResponse.json(
        { error: 'Dati mancanti: name, max_tables' },
        { status: 400 }
      )
    }

    // Crea area
    const { data: areaData, error: areaError } = await supabase
      .from('restaurant_areas')
      .insert([{ name, max_tables }])
      .select()
      .single()

    if (areaError) throw areaError

    const areaId = areaData.id

    // Auto-popola tavoli per la nuova area
    const { error: tablesError } = await supabase
      .from('table_occupancy')
      .insert(
        Array.from({ length: max_tables }, (_, i) => ({
          table_number: i + 1,
          area_id: areaId,
          status: 'available',
        }))
      )

    if (tablesError) throw tablesError

    return NextResponse.json({
      success: true,
      area: areaData,
      message: `Area "${name}" creata con ${max_tables} tavoli`,
    })
  } catch (error) {
    console.error('Errore POST area:', error)
    return NextResponse.json({ error: 'Errore server' }, { status: 500 })
  }
}

// PUT /api/areas - Aggiorna area (nome e numero tavoli)
export async function PUT(req: NextRequest) {
  try {
    const { id, name, max_tables } = await req.json()

    if (!id) {
      return NextResponse.json({ error: 'ID mancante' }, { status: 400 })
    }

    // Aggiorna area
    const { data, error } = await supabase
      .from('restaurant_areas')
      .update({ name, max_tables })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    // Se max_tables aumentato, aggiungi nuovi tavoli
    if (max_tables) {
      // Conta tavoli esistenti
      const { count: existingTables } = await supabase
        .from('table_occupancy')
        .select('*', { count: 'exact', head: true })
        .eq('area_id', id)

      const tablesToAdd = Math.max(0, max_tables - (existingTables || 0))

      if (tablesToAdd > 0) {
        const nextTableNumber = (existingTables || 0) + 1

        const { error: insertError } = await supabase
          .from('table_occupancy')
          .insert(
            Array.from({ length: tablesToAdd }, (_, i) => ({
              table_number: nextTableNumber + i,
              area_id: id,
              status: 'available',
            }))
          )

        if (insertError) throw insertError
      }
    }

    return NextResponse.json({
      success: true,
      area: data,
      message: `Area aggiornata`,
    })
  } catch (error) {
    console.error('Errore PUT area:', error)
    return NextResponse.json({ error: 'Errore server' }, { status: 500 })
  }
}

// DELETE /api/areas - Elimina area (e relativi tavoli)
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'ID mancante' }, { status: 400 })
    }

    // Elimina tavoli dell'area (cascata automatica da DB)
    const { error: deleteError } = await supabase
      .from('restaurant_areas')
      .delete()
      .eq('id', id)

    if (deleteError) throw deleteError

    return NextResponse.json({
      success: true,
      message: 'Area eliminata con tutti i tavoli',
    })
  } catch (error) {
    console.error('Errore DELETE area:', error)
    return NextResponse.json({ error: 'Errore server' }, { status: 500 })
  }
}