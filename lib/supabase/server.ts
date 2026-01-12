import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'

export async function supabaseServer() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          // In alcuni contesti (Server Components) cookies è read-only: non deve crashare.
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              ;(cookieStore as any).set(name, value, options)
            })
          } catch {
            // ok: niente set cookie in questo contesto
          }
        },
      },
    }
  )
}
