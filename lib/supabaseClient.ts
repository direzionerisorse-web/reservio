'use client'

import type { SupabaseClient } from '@supabase/supabase-js'
import { supabaseBrowser } from '@/lib/supabase/browser'

// Alias unico per tutto il codice client-side
export const supabase: SupabaseClient = supabaseBrowser()
