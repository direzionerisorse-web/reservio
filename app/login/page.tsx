// app/login/page.tsx
"use client";

export const dynamic = "force-dynamic";

import { Suspense } from "react";
import LoginInner from "./pageInner";

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-[#05070b] flex items-center justify-center">
      <div className="rounded-2xl border border-white/10 bg-white/5 px-6 py-4 text-white/80 font-extrabold">
        Loading…
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <LoginInner />
    </Suspense>
  );
}
