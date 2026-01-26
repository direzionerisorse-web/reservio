'use client'

import { useEffect } from 'react'
import { type AuthChangeEvent, type Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'

function writeAuthCookie(token: string | null) {
  if (typeof document === 'undefined') return

  if (!token) {
    document.cookie = `auth-token=; Path=/; Max-Age=0; SameSite=Lax`
    return
  }

  document.cookie = `auth-token=${encodeURIComponent(token)}; Path=/; SameSite=Lax`
}

export default function AuthTokenSync() {
  useEffect(() => {
    // 1) sync immediato
    supabase.auth.getSession().then(({ data }) => {
      writeAuthCookie(data?.session?.access_token ?? null)
    })

    // 2) sync su ogni cambio sessione
    const { data } = supabase.auth.onAuthStateChange(
      (_event: AuthChangeEvent, session: Session | null) => {
        writeAuthCookie(session?.access_token ?? null)
      }
    )

    return () => {
      data?.subscription?.unsubscribe()
    }
  }, [])

  return null
}
