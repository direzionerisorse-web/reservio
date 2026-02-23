// lib/database.types.ts
// -----------------------------------------------------------------------------
// Single source of truth: il Database type ufficiale sta in:
//   "@/lib/supabase/database.types"
// Questo file esiste solo per compatibilità con import vecchi (anti-drift 2030).
// -----------------------------------------------------------------------------

export type { Database, Json } from "@/lib/supabase/database.types";