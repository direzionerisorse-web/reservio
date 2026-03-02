// app/api/ai/ask-docs/route.ts
import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { supabase } from "@/lib/supabaseClient";

export const runtime = "nodejs";

// -----------------------------
//  Cookie helpers
// -----------------------------
function getCookieFromHeader(cookieHeader: string | null, name: string) {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";").map((s) => s.trim());
  for (const p of parts) {
    const eq = p.indexOf("=");
    if (eq <= 0) continue;
    const k = p.slice(0, eq).trim();
    const v = p.slice(eq + 1).trim();
    if (k === name) return decodeURIComponent(v);
  }
  return null;
}

function isLikelyUuid(v: string) {
  return /^[0-9a-fA-F-]{32,36}$/.test(v);
}

function getTenantId(req: Request) {
  const cookieHeader = req.headers.get("cookie");
  const rid =
    getCookieFromHeader(cookieHeader, "active-restaurant-id") ||
    getCookieFromHeader(cookieHeader, "restaurant_id");
  const t = (rid || "").trim();
  if (!t) return null;
  if (!isLikelyUuid(t)) return null;
  return t;
}

function getDbClientOrThrow() {
  const sb = supabaseAdmin() || supabase;
  if (!sb) throw new Error("supabase client unavailable");
  return sb;
}

// -----------------------------
//  Auth + membership (fail-closed)
// -----------------------------
function parseJsonSafe(raw: string): any | null {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function extractAccessTokenFromCookieHeader(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;

  // 1) cookie "sb-access-token" (alcuni setup)
  const direct = getCookieFromHeader(cookieHeader, "sb-access-token");
  if (direct && direct.trim()) return direct.trim();

  // 2) cookie "sb-*-auth-token" (Supabase auth helpers)
  // Valore può essere:
  // - JSON object { access_token, refresh_token, ... }
  // - JSON array ["access_token","refresh_token",...]
  const parts = cookieHeader.split(";").map((s) => s.trim());
  for (const p of parts) {
    const eq = p.indexOf("=");
    if (eq <= 0) continue;
    const k = p.slice(0, eq).trim();
    let v = p.slice(eq + 1).trim();
    if (!k) continue;

    const lk = k.toLowerCase();
    if (!lk.includes("auth-token")) continue;
    if (!lk.startsWith("sb-") && lk !== "supabase-auth-token") continue;

    try {
      v = decodeURIComponent(v);
    } catch {
      // ignore
    }

    const obj = parseJsonSafe(v);
    if (!obj) continue;

    if (Array.isArray(obj) && typeof obj[0] === "string" && obj[0].trim()) {
      return obj[0].trim();
    }
    if (typeof obj === "object" && typeof obj.access_token === "string" && obj.access_token.trim()) {
      return obj.access_token.trim();
    }
  }

  return null;
}

async function getAuthedUserOrNull(req: Request) {
  const cookieHeader = req.headers.get("cookie");
  const token = extractAccessTokenFromCookieHeader(cookieHeader);
  if (!token) return null;

  const sb = supabaseAdmin() || supabase;
  if (!sb) return null;

  try {
    const res = await sb.auth.getUser(token);
    const user = (res as any)?.data?.user || null;
    return user;
  } catch {
    return null;
  }
}

async function assertMemberOrThrow(sb: any, restaurantId: string, authUserId: string) {
  const { data, error } = await sb
    .from("restaurant_members")
    .select("id")
    .eq("restaurant_id", restaurantId)
    .eq("auth_user_id", authUserId)
    .limit(1);

  if (error) throw error;

  const row = (data?.[0] as any) || null;
  if (!row?.id) {
    const e: any = new Error("not-a-member");
    e.code = "NOT_MEMBER";
    throw e;
  }
}

// -----------------------------
//  Ranking helper
// -----------------------------
function scoreDoc(q: string, d: any) {
  const query = (q || "").toLowerCase();
  const title = String(d?.title || "").toLowerCase();
  const section = String(d?.section || "").toLowerCase();
  const content = String(d?.content || "").toLowerCase();
  const tags = Array.isArray(d?.tags) ? d.tags.map((x: any) => String(x || "").toLowerCase()) : [];

  let s = 0;
  if (title.includes(query)) s += 10;
  if (section.includes(query)) s += 6;

  const words = query.split(/\s+/).filter(Boolean).slice(0, 12);
  for (const w of words) {
    if (w.length < 3) continue;
    if (title.includes(w)) s += 4;
    if (section.includes(w)) s += 2;
    if (tags.some((t: string) => t.includes(w))) s += 3;
    if (content.includes(w)) s += 1;
  }

  return s;
}

const SYSTEM = `
Sei l’Assistente Operativo di WePAX per ristoranti.
Rispondi in ITALIANO, pratico e diretto.
Niente gergo tecnico (no parole tipo API, database, query, Next.js, ecc.).

Formato:
- Risposta operativa breve
- Passi numerati
- "Cosa controllare" (bullet)
- Se utile: "Se non funziona" (2-3 cause semplici)
`.trim();

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { q?: string };
    const question = String(body?.q || "").trim();

    if (!question) {
      return NextResponse.json({ ok: false, error: "Domanda mancante." }, { status: 400 });
    }

    // Auth required (enterprise, non pubblico)
    const user = await getAuthedUserOrNull(req);
    if (!user?.id) {
      return NextResponse.json(
        { ok: false, error: "Accesso non autorizzato. Effettua l’accesso e riprova." },
        { status: 401 },
      );
    }

    const tenantId = getTenantId(req);
    const sb = getDbClientOrThrow();

    // membership-first (fail-closed): se ho un tenant selezionato, devo essere membro
    if (tenantId) {
      try {
        await assertMemberOrThrow(sb, tenantId, String(user.id));
      } catch (e: any) {
        if (String(e?.code || "") === "NOT_MEMBER") {
          return NextResponse.json(
            { ok: false, error: "Accesso non autorizzato per questo ristorante." },
            { status: 403 },
          );
        }
        throw e;
      }
    }

    // 1) tenant docs attive (solo se tenantId valido + membership ok)
    let tenantDocs: any[] = [];
    if (tenantId) {
      const { data, error } = await sb
        .from("ai_docs")
        .select("id,title,section,content,tags,restaurant_id,version,is_active,updated_at")
        .eq("restaurant_id", tenantId)
        .eq("is_active", true)
        .order("updated_at", { ascending: false })
        .limit(200);

      if (error) throw error;
      tenantDocs = (data || []) as any[];
    }

    // 2) global docs attive
    const { data: gData, error: gErr } = await sb
      .from("ai_docs")
      .select("id,title,section,content,tags,restaurant_id,version,is_active,updated_at")
      .is("restaurant_id", null)
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(200);

    if (gErr) throw gErr;
    const globalDocs = (gData || []) as any[];

    // 3) ranking (tenant-first by pool order, then score)
    const pool = [...tenantDocs, ...globalDocs];
    const ranked = pool
      .map((d) => ({ d, s: scoreDoc(question, d) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 4)
      .map((x) => x.d);

    if (ranked.length === 0) {
      return NextResponse.json({
        ok: true,
        answer:
          "Non trovo ancora una sezione del manuale adatta. Prova a rigenerare la documentazione e ripeti la domanda.",
        sources: [],
        tenantIdUsed: tenantId || null,
      });
    }

    // 4) build context
    const context = ranked
      .map((d, i) => {
        const src = d.restaurant_id ? "TENANT" : "GLOBAL";
        const head = `Fonte ${i + 1} (${src}) — ${d.title} — ${d.section} — v${d.version ?? 1}`;
        const bodyTxt = String(d.content || "").slice(0, 2600);
        return `${head}\n${bodyTxt}`;
      })
      .join("\n\n---\n\n");

    // 5) LLM answer (se key presente), altrimenti fallback “estratto”
    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json({
        ok: true,
        answer:
          "Servizio AI non configurato. Ti lascio comunque le sezioni più rilevanti del manuale da cui prendere i passi operativi.",
        sources: ranked.map((d) => ({
          title: d.title,
          section: d.section,
          scope: d.restaurant_id ? "tenant" : "global",
          version: d.version ?? 1,
        })),
        context_preview: context.slice(0, 2000),
        tenantIdUsed: tenantId || null,
      });
    }

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY! });

    const chat = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      temperature: 0.2,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: `Domanda: ${question}\n\nManuale (estratti):\n${context}` },
      ],
    });

    const answer = chat.choices[0]?.message?.content?.trim() || "Non riesco a rispondere ora. Riprova.";

    return NextResponse.json({
      ok: true,
      answer,
      sources: ranked.map((d) => ({
        title: d.title,
        section: d.section,
        scope: d.restaurant_id ? "tenant" : "global",
        version: d.version ?? 1,
      })),
      tenantIdUsed: tenantId || null,
    });
  } catch (e) {
    console.error("ask-docs error:", e);
    return NextResponse.json({ ok: false, error: "Errore durante la richiesta." }, { status: 200 });
  }
}