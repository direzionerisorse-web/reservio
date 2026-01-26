// app/api/areas/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export const dynamic = 'force-dynamic'

function jsonError(message: string, status = 400, extra?: any) {
  return NextResponse.json({ ok: false, error: message, ...extra }, { status })
}

function parseCookieHeader(cookieHeader: string | null) {
  const out: Record<string, string> = {}
  if (!cookieHeader) return out
  const parts = cookieHeader.split(';')
  for (const p of parts) {
    const [k, ...rest] = p.trim().split('=')
    if (!k) continue
    out[k] = decodeURIComponent(rest.join('=') || '')
  }
  return out
}

function getCookie(req: NextRequest, name: string): string | null {
  const all = parseCookieHeader(req.headers.get('cookie'))
  const v = all[name]
  return v ? String(v) : null
}

function asString(v: any): string | null {
  if (v === null || v === undefined) return null
  const s = String(v).trim()
  if (!s) return null
  if (s.toLowerCase() === 'null' || s.toLowerCase() === 'undefined') return null
  return s
}

function safeInt(v: any, fallback = 0) {
  const n = Number(v)
  return Number.isFinite(n) ? Math.trunc(n) : fallback
}

function sumCap(tables: any[]) {
  return (tables || []).reduce((s, t) => s + safeInt(t?.capacity, 0), 0)
}

function normLabel(s: any) {
  return String(s || '').trim().toLowerCase()
}

function parseOptionalPositiveInt(v: any): number | null {
  if (v === null || v === undefined) return null
  const s = String(v).trim()
  if (!s) return null
  const n = safeInt(s, -1)
  if (!Number.isFinite(n) || n < 1) return null
  return n
}

async function resolveAuthUserId(sb: any, req: NextRequest): Promise<string | null> {
  // 1) Bearer token (preferito, usato dal tuo client)
  const authHeader = req.headers.get('authorization') || req.headers.get('Authorization') || ''
  const token = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : ''
  if (token) {
    const { data: userData, error } = await sb.auth.getUser(token)
    if (!error && userData?.user?.id) return userData.user.id
  }

  // 2) fallback cookie "auth-token" (NEL TUO PROGETTO = user.id)  ⚠️ mantenuto per compat
  const cookieUid = getCookie(req, 'auth-token')
  return cookieUid ? String(cookieUid) : null
}

function resolveRestaurantId(req: NextRequest, body?: any): string | null {
  const fromBody = asString(body?.restaurant_id ?? body?.restaurantId)
  if (fromBody) return fromBody

  const url = new URL(req.url)
  const fromQuery = asString(url.searchParams.get('restaurant_id') ?? url.searchParams.get('restaurantId'))
  if (fromQuery) return fromQuery

  return asString(getCookie(req, 'active-restaurant-id')) || asString(getCookie(req, 'restaurant_id')) || null
}

async function ensureMembership(sb: any, authUserId: string, restaurantId: string) {
  const mem = await sb
    .from('restaurant_members')
    .select('role')
    .eq('auth_user_id', authUserId)
    .eq('restaurant_id', restaurantId)
    .maybeSingle()

  if (!mem.error && mem.data) return { ok: true as const }
  return { ok: false as const, status: 403, message: 'Forbidden: no membership for this restaurant' }
}

async function fetchUsedNumbers(sb: any, restaurantId: string): Promise<Set<number>> {
  const used = new Set<number>()
  // setup-time: ok prendere tutte le table_number
  const { data, error } = await sb
    .from('table_occupancy')
    .select('table_number')
    .eq('restaurant_id', restaurantId)

  if (error) throw error
  for (const r of data || []) {
    const n = safeInt((r as any)?.table_number, 0)
    if (n > 0) used.add(n)
  }
  return used
}

function nextFreeNumber(used: Set<number>, startFrom: number) {
  let n = Math.max(1, safeInt(startFrom, 1))
  while (used.has(n)) n++
  return n
}

// =====================================================
// GET /api/areas - Aree + tavoli (tenant scoped)
// ritorna anche max_tables (calcolata) + max_capacity (calcolata)
// =====================================================
export async function GET(req: NextRequest) {
  try {
    const sb = supabaseAdmin()
    if (!sb) return jsonError('Server misconfigured: supabaseAdmin() returned null', 500)

    const authUserId = await resolveAuthUserId(sb, req)
    if (!authUserId) return jsonError('Unauthorized', 401)

    const restaurantId = resolveRestaurantId(req)
    if (!restaurantId) return jsonError('restaurant_id mancante', 400)

    const mem = await ensureMembership(sb, authUserId, restaurantId)
    if (!mem.ok) return jsonError(mem.message, mem.status)

    const { data: areas, error: areasError } = await sb
      .from('restaurant_areas')
      .select('id, name, max_tables, restaurant_id')
      .eq('restaurant_id', restaurantId)
      .order('name')

    if (areasError) throw areasError

    const { data: allTables, error: tablesError } = await sb
      .from('table_occupancy')
      .select('id, area_id, table_number, table_label, capacity, x, y, w, h, rotation, shape, status')
      .eq('restaurant_id', restaurantId)
      .order('area_id')
      .order('table_number')

    if (tablesError) throw tablesError

    const byArea = new Map<string, any[]>()
    for (const t of allTables || []) {
      const k = String((t as any).area_id)
      const list = byArea.get(k) || []
      list.push(t)
      byArea.set(k, list)
    }

    const areasWithTables = (areas || []).map((area: any) => {
      const list = byArea.get(String(area.id)) || []
      const tables = list.map((t: any) => ({
        id: t.id,
        table_number: t.table_number,
        table_label: t.table_label,
        capacity: safeInt(t.capacity, 4),
        x: t.x,
        y: t.y,
        w: t.w,
        h: t.h,
        rotation: t.rotation,
        shape: t.shape,
        status: t.status,
      }))

      const computedMaxTables = tables.length
      const computedMaxCapacity = sumCap(tables)

      return {
        id: area.id,
        restaurant_id: area.restaurant_id,
        name: area.name,
        max_tables: computedMaxTables,
        max_capacity: computedMaxCapacity,
        tables,
        _db_max_tables: area.max_tables ?? null,
      }
    })

    // Sync max_tables (non bloccante)
    try {
      const updates = areasWithTables
        .filter((a: any) => safeInt(a._db_max_tables, -1) !== safeInt(a.max_tables, 0))
        .map((a: any) =>
          sb
            .from('restaurant_areas')
            .update({ max_tables: safeInt(a.max_tables, 0), updated_at: new Date().toISOString() } as any)
            .eq('id', a.id)
            .eq('restaurant_id', restaurantId)
        )
      if (updates.length) await Promise.all(updates)
    } catch (e) {
      console.warn('⚠️ max_tables sync warning (non bloccante):', e)
    }

    return NextResponse.json({ ok: true, areas: areasWithTables })
  } catch (error: any) {
    console.error('Errore GET aree:', error)
    return NextResponse.json(
      { ok: false, error: 'Errore caricamento aree', details: String(error?.message || error) },
      { status: 500 }
    )
  }
}

// =====================================================
// POST /api/areas - Crea area + tavoli (numerazione libera)
// body: { restaurant_id?, name, tables:[{table_label, table_number?, capacity}] }
// - table_number: opzionale, ma se presente deve essere unico nel ristorante
// =====================================================
export async function POST(req: NextRequest) {
  try {
    const sb = supabaseAdmin()
    if (!sb) return jsonError('Server misconfigured: supabaseAdmin() returned null', 500)

    const authUserId = await resolveAuthUserId(sb, req)
    if (!authUserId) return jsonError('Unauthorized', 401)

    const body = await req.json().catch(() => null)
    if (!body) return jsonError('Invalid JSON body', 400)

    const restaurantId = resolveRestaurantId(req, body)
    if (!restaurantId) return jsonError('restaurant_id mancante', 400)

    const mem = await ensureMembership(sb, authUserId, restaurantId)
    if (!mem.ok) return jsonError(mem.message, mem.status)

    const name = asString(body.name)
    const tables = Array.isArray(body.tables) ? body.tables : null
    if (!name || !tables || tables.length === 0) return jsonError('Nome area e almeno un tavolo richiesti', 400)

    // Duplicati nel payload (label per area + number per area/payload)
    const seenLabel = new Set<string>()
    const seenNum = new Set<number>()

    for (const t of tables) {
      const label = asString(t?.table_label)
      if (!label) return jsonError('Tutti i tavoli devono avere un nome', 400)

      const k = normLabel(label)
      if (seenLabel.has(k)) return jsonError(`Nome tavolo duplicato nell’area: "${label}"`, 400)
      seenLabel.add(k)

      const cap = Number(t?.capacity)
      if (!Number.isFinite(cap) || cap < 1) return jsonError('Capienza deve essere >= 1', 400)

      const num = parseOptionalPositiveInt(t?.table_number)
      if (num !== null) {
        if (seenNum.has(num)) return jsonError(`Numero tavolo duplicato nel payload: ${num}`, 400)
        seenNum.add(num)
      }
    }

    // 1) crea area
    const { data: areaData, error: areaError } = await sb
      .from('restaurant_areas')
      .insert([{ name, restaurant_id: restaurantId, max_tables: safeInt(tables.length, 0) } as any])
      .select()
      .single()

    if (areaError) throw areaError
    const areaId = areaData.id

    // 2) numeri usati nel ristorante (unici)
    const usedNumbers = await fetchUsedNumbers(sb, restaurantId)

    // 3) crea tavoli
    let autoCursor = nextFreeNumber(usedNumbers, 1)

    const tablesToCreate = tables.map((t: any, idx: number) => {
      const posX = (idx % 7) * 120
      const posY = Math.floor(idx / 7) * 100

      const label = asString(t.table_label) || `Tavolo ${idx + 1}`

      let num = parseOptionalPositiveInt(t?.table_number)
      if (num === null) {
        num = nextFreeNumber(usedNumbers, autoCursor)
      }
      if (usedNumbers.has(num)) {
        throw new Error(`Numero tavolo già usato nel ristorante: ${num}`)
      }
      usedNumbers.add(num)
      autoCursor = num + 1

      return {
        restaurant_id: restaurantId,
        area_id: areaId,
        table_number: num,
        table_label: label,
        capacity: Number(t.capacity),
        status: 'available',
        guests_count: 0,
        x: posX,
        y: posY,
        w: 100,
        h: 100,
        rotation: 0,
        shape: 'round',
        locked: false,
      }
    })

    const { error: tablesError } = await sb.from('table_occupancy').insert(tablesToCreate)
    if (tablesError) throw tablesError

    return NextResponse.json({
      ok: true,
      area: areaData,
      message: `Area "${name}" creata con ${tables.length} tavoli`,
    })
  } catch (error: any) {
    console.error('Errore POST area:', error)
    return NextResponse.json(
      { ok: false, error: 'Errore creazione area', details: String(error?.message || error) },
      { status: 500 }
    )
  }
}

// =====================================================
// PUT /api/areas - Aggiorna area + REPLACE tavoli (preserva layout per i tavoli esistenti)
// body: { id, name, tables:[{id?, table_label, table_number?, capacity}] }
// - Se un tavolo esiste (match per id, altrimenti per table_number nella stessa area), aggiorna solo label/number/capacity
//   e mantiene x/y/w/h/shape/rotation/status.
// - I tavoli NON presenti nel payload vengono eliminati (come il tuo comportamento precedente, ma senza “reset layout” sugli altri).
// =====================================================
export async function PUT(req: NextRequest) {
  try {
    const sb = supabaseAdmin()
    if (!sb) return jsonError('Server misconfigured: supabaseAdmin() returned null', 500)

    const authUserId = await resolveAuthUserId(sb, req)
    if (!authUserId) return jsonError('Unauthorized', 401)

    const body = await req.json().catch(() => null)
    if (!body) return jsonError('Invalid JSON body', 400)

    const areaId = asString(body.id)
    const name = asString(body.name)
    const tables = Array.isArray(body.tables) ? body.tables : null

    if (!areaId || !name) return jsonError('ID e nome richiesti', 400)
    if (!tables || tables.length === 0) return jsonError('Invia almeno un tavolo per aggiornare l’area', 400)

    const { data: areaInfo, error: areaInfoErr } = await sb
      .from('restaurant_areas')
      .select('id, restaurant_id')
      .eq('id', areaId)
      .single()

    if (areaInfoErr || !areaInfo) return jsonError('Area non trovata', 404)
    const restaurantId = String(areaInfo.restaurant_id)

    const mem = await ensureMembership(sb, authUserId, restaurantId)
    if (!mem.ok) return jsonError(mem.message, mem.status)

    // valida payload
    const seenLabel = new Set<string>()
    const seenNum = new Set<number>()

    for (const t of tables) {
      const label = asString(t?.table_label)
      if (!label) return jsonError('Tutti i tavoli devono avere un nome', 400)

      const k = normLabel(label)
      if (seenLabel.has(k)) return jsonError(`Nome tavolo duplicato nell’area: "${label}"`, 400)
      seenLabel.add(k)

      const cap = Number(t?.capacity)
      if (!Number.isFinite(cap) || cap < 1) return jsonError('Capienza deve essere >= 1', 400)

      const num = parseOptionalPositiveInt(t?.table_number)
      if (num !== null) {
        if (seenNum.has(num)) return jsonError(`Numero tavolo duplicato nel payload: ${num}`, 400)
        seenNum.add(num)
      }
    }

    // aggiorna area name + max_tables
    const { data: areaData, error: areaError } = await sb
      .from('restaurant_areas')
      .update({ name, max_tables: safeInt(tables.length, 0), updated_at: new Date().toISOString() } as any)
      .eq('id', areaId)
      .eq('restaurant_id', restaurantId)
      .select()
      .single()

    if (areaError) throw areaError

    // carica tavoli esistenti dell’area
    const { data: existingAreaTables, error: exErr } = await sb
      .from('table_occupancy')
      .select('id, area_id, table_number, table_label, capacity, x, y, w, h, rotation, shape, status, locked')
      .eq('restaurant_id', restaurantId)
      .eq('area_id', areaId)

    if (exErr) throw exErr

    const byId = new Map<string, any>()
    const byNumInArea = new Map<number, any>()
    for (const t of existingAreaTables || []) {
      byId.set(String((t as any).id), t)
      const n = safeInt((t as any).table_number, 0)
      if (n > 0) byNumInArea.set(n, t)
    }

    // numeri usati nel ristorante, ma ESCLUDENDO quelli dell’area corrente (li gestiamo noi)
    const usedNumbers = await fetchUsedNumbers(sb, restaurantId)
    for (const t of existingAreaTables || []) {
      const n = safeInt((t as any).table_number, 0)
      if (n > 0) usedNumbers.delete(n)
    }

    // assegna numeri mancanti (se table_number è null)
    let autoCursor = nextFreeNumber(usedNumbers, 1)

    // build operazioni
    const keepIds = new Set<string>()
    const numbersReserved = new Set<number>() // numeri già assegnati nel nuovo set

    const updates: Array<{ id: string; patch: any }> = []
    const inserts: any[] = []

    for (let idx = 0; idx < tables.length; idx++) {
      const t = tables[idx]

      const incomingId = asString(t?.id)
      const incomingLabel = asString(t?.table_label) || `Tavolo ${idx + 1}`
      const incomingCap = safeInt(t?.capacity, 1)

      let incomingNum = parseOptionalPositiveInt(t?.table_number)
      if (incomingNum === null) {
        incomingNum = nextFreeNumber(usedNumbers, autoCursor)
      }

      // numero deve essere unico nel nuovo set
      if (numbersReserved.has(incomingNum)) {
        return jsonError(`Numero tavolo duplicato nel payload: ${incomingNum}`, 400)
      }
      numbersReserved.add(incomingNum)

      // se numero è già usato da altre aree del ristorante: errore
      if (usedNumbers.has(incomingNum)) {
        return jsonError(`Numero tavolo già usato nel ristorante: ${incomingNum}`, 400)
      }

      // match esistente: prima per id, poi per table_number nella stessa area
      let match: any = null
      if (incomingId && byId.has(incomingId)) {
        match = byId.get(incomingId)
      } else {
        // match per numero nella stessa area (utile se non mandi id)
        const exByNum = byNumInArea.get(incomingNum)
        if (exByNum) match = exByNum
      }

      if (match?.id) {
        // UPDATE (preserva layout)
        keepIds.add(String(match.id))
        updates.push({
          id: String(match.id),
          patch: {
            table_label: incomingLabel,
            table_number: incomingNum,
            capacity: incomingCap,
            updated_at: new Date().toISOString(),
          },
        })
      } else {
        // INSERT
        const posX = (idx % 7) * 120
        const posY = Math.floor(idx / 7) * 100

        inserts.push({
          restaurant_id: restaurantId,
          area_id: areaId,
          table_number: incomingNum,
          table_label: incomingLabel,
          capacity: incomingCap,
          status: 'available',
          guests_count: 0,
          x: posX,
          y: posY,
          w: 100,
          h: 100,
          rotation: 0,
          shape: 'round',
          locked: false,
        })
      }

      // riserva numero per evitare auto collisioni successive
      usedNumbers.add(incomingNum)
      autoCursor = incomingNum + 1
    }

    // esegui updates
    if (updates.length) {
      await Promise.all(
        updates.map((u) =>
          sb
            .from('table_occupancy')
            .update(u.patch)
            .eq('id', u.id)
            .eq('restaurant_id', restaurantId)
            .eq('area_id', areaId)
        )
      )
    }

    // esegui inserts
    if (inserts.length) {
      const { error: insErr } = await sb.from('table_occupancy').insert(inserts)
      if (insErr) throw insErr
    }

    // DELETE dei tavoli rimossi (replace)
    const toDelete = (existingAreaTables || [])
      .filter((x: any) => !keepIds.has(String(x.id)))
      .map((x: any) => String(x.id))

    if (toDelete.length) {
      const { error: delErr } = await sb
        .from('table_occupancy')
        .delete()
        .in('id', toDelete)
        .eq('restaurant_id', restaurantId)
        .eq('area_id', areaId)

      if (delErr) throw delErr
    }

    return NextResponse.json({ ok: true, area: areaData, message: `Area "${name}" aggiornata` })
  } catch (error: any) {
    console.error('Errore PUT area:', error)
    return NextResponse.json(
      { ok: false, error: 'Errore aggiornamento', details: String(error?.message || error) },
      { status: 500 }
    )
  }
}

// =====================================================
// DELETE /api/areas?id=... - Elimina area e tavoli
// =====================================================
export async function DELETE(req: NextRequest) {
  try {
    const sb = supabaseAdmin()
    if (!sb) return jsonError('Server misconfigured: supabaseAdmin() returned null', 500)

    const authUserId = await resolveAuthUserId(sb, req)
    if (!authUserId) return jsonError('Unauthorized', 401)

    const { searchParams } = new URL(req.url)
    const id = asString(searchParams.get('id'))
    if (!id) return jsonError('ID mancante', 400)

    const { data: areaInfo, error: areaInfoErr } = await sb
      .from('restaurant_areas')
      .select('id, restaurant_id')
      .eq('id', id)
      .single()

    if (areaInfoErr || !areaInfo) return jsonError('Area non trovata', 404)
    const restaurantId = String(areaInfo.restaurant_id)

    const mem = await ensureMembership(sb, authUserId, restaurantId)
    if (!mem.ok) return jsonError(mem.message, mem.status)

    const { error: delTablesError } = await sb
      .from('table_occupancy')
      .delete()
      .eq('restaurant_id', restaurantId)
      .eq('area_id', id)

    if (delTablesError) throw delTablesError

    const { error: delAreaError } = await sb
      .from('restaurant_areas')
      .delete()
      .eq('id', id)
      .eq('restaurant_id', restaurantId)

    if (delAreaError) throw delAreaError

    return NextResponse.json({ ok: true, message: 'Area e tavoli eliminati' })
  } catch (error: any) {
    console.error('Errore DELETE area:', error)
    return NextResponse.json(
      { ok: false, error: 'Errore eliminazione', details: String(error?.message || error) },
      { status: 500 }
    )
  }
}
