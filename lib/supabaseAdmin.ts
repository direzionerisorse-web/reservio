// lib/supabaseAdmin.ts
import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

type AnySb = SupabaseClient<any>

declare global {
  // eslint-disable-next-line no-var
  var __reservio_supabase_admin__: AnySb | undefined
}

export function supabaseAdmin(): AnySb | null {
  // ✅ singleton: evita creare 100 client in dev/hot-reload
  if (global.__reservio_supabase_admin__) return global.__reservio_supabase_admin__

  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !key) return null

  const sb = createClient<any>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  global.__reservio_supabase_admin__ = sb
  return sb
}
