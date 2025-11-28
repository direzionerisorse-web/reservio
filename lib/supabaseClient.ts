// lib/supabaseClient.ts
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string

// Inizializza il client
export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Re-esporta la funzione (senza creare dipendenze circolari)
export { updateReservationStatus } from './supabase'
