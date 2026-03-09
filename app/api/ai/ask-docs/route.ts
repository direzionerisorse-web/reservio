// app/api/ai/ask-docs/route.ts
import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

export const runtime = "nodejs";

type AskDocsContext = {
  pathname?: string;
  pageKey?: string;
  moduleKey?: string;
  source?: "widget" | "docs" | "sidebar" | "cockpit" | "unknown";
  inputMode?: "text" | "voice";
  doc?: {
    id?: string | number;
    title?: string | null;
    section?: string | null;
    tags?: string[] | null;
    excerpt?: string | null;
  };
};

type AskDocsBody = {
  q?: string;
  context?: AskDocsContext | null;
};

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
  const cookieStorePromise = cookies();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anon) throw new Error("supabase client unavailable");

  const sb = createServerClient(url, anon, {
    cookies: {
      get: async (name: string) => {
        const ck = await cookieStorePromise;
        return ck.get(name)?.value;
      },
      set: async (name: string, value: string, options: any) => {
        const ck = await cookieStorePromise;
        ck.set({ name, value, ...options });
      },
      remove: async (name: string, options: any) => {
        const ck = await cookieStorePromise;
        ck.set({ name, value: "", ...options, maxAge: 0 });
      },
    },
  });

  return sb;
}

// -----------------------------
//  Auth + membership (fail-closed)
// -----------------------------
async function getAuthedUserOrNull(sb: any) {
  try {
    const res = await sb.auth.getUser();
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
//  Context helpers
// -----------------------------
function safeText(v: any, max = 200) {
  return String(v ?? "").trim().slice(0, Math.max(0, max));
}

function sanitizeContext(input: any): AskDocsContext | null {
  const raw = input && typeof input === "object" ? input : null;
  if (!raw) return null;

  const sourceRaw = safeText(raw.source, 20).toLowerCase();
  const source: AskDocsContext["source"] =
    sourceRaw === "widget" ||
    sourceRaw === "docs" ||
    sourceRaw === "sidebar" ||
    sourceRaw === "cockpit"
      ? sourceRaw
      : "unknown";

  const inputModeRaw = safeText(raw.inputMode, 20).toLowerCase();
  const inputMode: AskDocsContext["inputMode"] =
    inputModeRaw === "voice" ? "voice" : "text";

  const docIn = raw.doc && typeof raw.doc === "object" ? raw.doc : null;

  return {
    pathname: safeText(raw.pathname, 220) || undefined,
    pageKey: safeText(raw.pageKey, 120) || undefined,
    moduleKey: safeText(raw.moduleKey, 80) || undefined,
    source,
    inputMode,
    doc: docIn
      ? {
          id: docIn.id,
          title: docIn.title ? safeText(docIn.title, 180) : null,
          section: docIn.section ? safeText(docIn.section, 220) : null,
          tags: Array.isArray(docIn.tags)
            ? docIn.tags.map((x: any) => safeText(x, 60)).filter(Boolean).slice(0, 12)
            : null,
          excerpt: docIn.excerpt ? safeText(docIn.excerpt, 1200) : null,
        }
      : undefined,
  };
}

function buildQueryHints(question: string, context: AskDocsContext | null): string[] {
  const parts: string[] = [];

  const q = safeText(question, 500);
  if (q) parts.push(q);

  const moduleKey = safeText(context?.moduleKey, 80);
  if (moduleKey) parts.push(moduleKey.replace(/[_-]+/g, " "));

  const pageKey = safeText(context?.pageKey, 120);
  if (pageKey) parts.push(pageKey.replace(/[_-]+/g, " "));

  const pathname = safeText(context?.pathname, 220);
  if (pathname) parts.push(pathname.replace(/\//g, " "));

  const docTitle = safeText(context?.doc?.title, 180);
  if (docTitle) parts.push(docTitle);

  const docSection = safeText(context?.doc?.section, 220);
  if (docSection) parts.push(docSection);

  if (Array.isArray(context?.doc?.tags)) {
    for (const tag of context!.doc!.tags!) {
      const t = safeText(tag, 60);
      if (t) parts.push(t);
    }
  }

  return Array.from(new Set(parts.map((x) => x.trim()).filter(Boolean))).slice(0, 16);
}

// -----------------------------
//  Ranking helper
// -----------------------------
function scoreDoc(q: string, d: any, context?: AskDocsContext | null) {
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

  const moduleKey = String(context?.moduleKey || "").toLowerCase().trim();
  if (moduleKey) {
    if (title.includes(moduleKey)) s += 4;
    if (section.includes(moduleKey)) s += 3;
    if (tags.some((t: string) => t.includes(moduleKey))) s += 3;
    if (content.includes(moduleKey)) s += 1;
  }

  const docTitle = String(context?.doc?.title || "").toLowerCase().trim();
  if (docTitle) {
    if (title.includes(docTitle)) s += 8;
    if (section.includes(docTitle)) s += 2;
  }

  const docSection = String(context?.doc?.section || "").toLowerCase().trim();
  if (docSection) {
    if (section.includes(docSection)) s += 8;
    if (title.includes(docSection)) s += 2;
  }

  if (Array.isArray(context?.doc?.tags)) {
    for (const tagRaw of context.doc!.tags!) {
      const tag = String(tagRaw || "").toLowerCase().trim();
      if (!tag) continue;
      if (tags.some((t: string) => t.includes(tag))) s += 4;
      if (title.includes(tag)) s += 2;
      if (section.includes(tag)) s += 2;
      if (content.includes(tag)) s += 1;
    }
  }

  return s;
}

function buildManualContext(ranked: any[], context: AskDocsContext | null) {
  const ctxHead: string[] = [];

  if (context?.moduleKey) ctxHead.push(`Modulo aperto: ${context.moduleKey}`);
  if (context?.pageKey) ctxHead.push(`Pagina: ${context.pageKey}`);
  if (context?.pathname) ctxHead.push(`Percorso: ${context.pathname}`);
  if (context?.source) ctxHead.push(`Origine richiesta: ${context.source}`);
  if (context?.inputMode) ctxHead.push(`Modalità input: ${context.inputMode}`);

  if (context?.doc?.title) ctxHead.push(`Documento collegato: ${context.doc.title}`);
  if (context?.doc?.section) ctxHead.push(`Sezione collegata: ${context.doc.section}`);
  if (Array.isArray(context?.doc?.tags) && context!.doc!.tags!.length) {
    ctxHead.push(`Tag collegati: ${context!.doc!.tags!.join(", ")}`);
  }
  if (context?.doc?.excerpt) {
    ctxHead.push(`Estratto collegato: ${context.doc.excerpt}`);
  }

  const docsText = ranked
    .map((d, i) => {
      const src = d.restaurant_id ? "TENANT" : "GLOBAL";
      const head = `Fonte ${i + 1} (${src}) — ${d.title} — ${d.section} — v${d.version ?? 1}`;
      const bodyTxt = String(d.content || "").slice(0, 2600);
      return `${head}\n${bodyTxt}`;
    })
    .join("\n\n---\n\n");

  if (!ctxHead.length) return docsText;

  return [`CONTESTO PAGINA/MODULO`, ...ctxHead, "", "MANUALE (estratti)", docsText].join("\n");
}

const SYSTEM = `
Sei l’Assistente Operativo di WePAX per ristoranti.
Rispondi in ITALIANO, pratico e diretto.
Niente gergo tecnico (no parole tipo API, database, query, Next.js, ecc.).

Regole:
- Usa il contesto pagina/modulo se presente.
- Se la domanda arriva da un documento o da una sezione specifica, resta coerente con quel contesto.
- Non inventare funzioni che non emergono dal materiale fornito.
- Se il manuale non basta, dillo in modo semplice.

Formato:
- Risposta operativa breve
- Passi numerati
- "Cosa controllare" (bullet)
- Se utile: "Se non funziona" (2-3 cause semplici)
`.trim();

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as AskDocsBody;
    const question = String(body?.q || "").trim();
    const context = sanitizeContext(body?.context);

    if (!question) {
      return NextResponse.json({ ok: false, error: "Domanda mancante." }, { status: 400 });
    }

    const sb = getDbClientOrThrow();

    const user = await getAuthedUserOrNull(sb);
    if (!user?.id) {
      return NextResponse.json(
        { ok: false, error: "Accesso non autorizzato. Effettua l’accesso e riprova." },
        { status: 401 }
      );
    }

    const tenantId = getTenantId(req);

    if (tenantId) {
      try {
        await assertMemberOrThrow(sb, tenantId, String(user.id));
      } catch (e: any) {
        if (String(e?.code || "") === "NOT_MEMBER") {
          return NextResponse.json(
            { ok: false, error: "Accesso non autorizzato per questo ristorante." },
            { status: 403 }
          );
        }
        throw e;
      }
    }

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

    const { data: gData, error: gErr } = await sb
      .from("ai_docs")
      .select("id,title,section,content,tags,restaurant_id,version,is_active,updated_at")
      .is("restaurant_id", null)
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(200);

    if (gErr) throw gErr;
    const globalDocs = (gData || []) as any[];

    const queryHints = buildQueryHints(question, context);
    const scoringQuery = queryHints.join(" ").trim() || question;

    const pool = [...tenantDocs, ...globalDocs];
    const ranked = pool
      .map((d) => ({ d, s: scoreDoc(scoringQuery, d, context) }))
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
        contextUsed: context,
      });
    }

    const manualContext = buildManualContext(ranked, context);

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
        context_preview: manualContext.slice(0, 2000),
        tenantIdUsed: tenantId || null,
        contextUsed: context,
      });
    }

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY! });

    const chat = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      temperature: 0.2,
      messages: [
        { role: "system", content: SYSTEM },
        {
          role: "user",
          content: `Domanda: ${question}\n\nContesto operativo e manuale:\n${manualContext}`,
        },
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
      contextUsed: context,
    });
  } catch (e) {
    console.error("ask-docs error:", e);
    return NextResponse.json({ ok: false, error: "Errore durante la richiesta." }, { status: 200 });
  }
}