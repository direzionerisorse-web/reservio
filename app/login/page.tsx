'use client'

export const dynamic = "force-dynamic";

import { Suspense } from 'react'
import LoginInner from './pageInner'

export default function LoginPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <LoginInner />
    </Suspense>
  )
}
