export const dynamic = "force-dynamic";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCanonicalAppUrl, getRequestHost, isAppHost } from "@/lib/server/host";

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

export default async function LoginPage() {
  const requestHeaders = await headers();
  const host = getRequestHost(requestHeaders);

  if (!isAppHost(host)) {
    redirect(getCanonicalAppUrl("/login"));
  }

  return (
    <Suspense fallback={<LoadingScreen />}>
      <LoginInner />
    </Suspense>
  );
}
