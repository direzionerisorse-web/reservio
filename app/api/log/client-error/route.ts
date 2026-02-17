// app/api/log/client-error/route.ts

import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ClientErrorPayload = {
  errorId?: string | null;
  digest?: string | null;
  name?: string | null;
  message?: string | null;
  url?: string | null;
  userAgent?: string | null;
  at?: string | null; // ISO
  meta?: Record<string, unknown> | null;
};

function safeText(v: unknown, max = 2000): string | null {
  if (v == null) return null;
  if (typeof v === "string") return v.length > max ? v.slice(0, max) : v;
  try {
    const s = JSON.stringify(v);
    return s.length > max ? s.slice(0, max) : s;
  } catch {
    return String(v).slice(0, max);
  }
}

export async function POST(req: Request) {
  try {
    const json = (await req
      .json()
      .catch(() => null)) as ClientErrorPayload | null;

    const payload: ClientErrorPayload = {
      errorId: safeText(json?.errorId, 120),
      digest: safeText(json?.digest, 200),
      name: safeText(json?.name, 200),
      message: safeText(json?.message, 2000),
      url: safeText(json?.url, 500),
      userAgent: safeText(json?.userAgent, 400),
      at: safeText(json?.at, 80) ?? new Date().toISOString(),
      meta: (json?.meta && typeof json.meta === "object"
        ? json.meta
        : null) as any,
    };

    // Best-effort log: non deve MAI rompere l'app
    console.error("[client-error]", payload);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
