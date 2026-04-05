// app/api/assistant_v7/assistant_director_context.ts
// Director Context Runtime Helpers
// Estrae dal runtime Groq il blocco Director Context
// senza cambiare il comportamento operativo.

import { GET as getDirector2030ContextRoute } from "../director2030/context/route";
import type { AssistantUiContext } from "./assistant_nora_prompt";

export type DirectorContextSection = {
  status: "ready" | "partial" | "missing";
  facts: string[];
};

export type DirectorContextSnapshot = {
  now: string;
  service_date: string;
  horizon_minutes: number;
  signals: {
    expected_pax: number;
    tasks_total: number;
    departments_count: number;
    coverage_ratio: number;
    checkin_ratio: number;
    peak_window: string | null;
    peak_in_minutes: number | null;
    briefing_excerpt: string | null;
  };
  sections: {
    pre_service: DirectorContextSection;
    live_service: DirectorContextSection;
    post_service: DirectorContextSection;
  };
  facts: string[];
};

function getLocalISODate(d: Date = new Date()): string {
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  const local = new Date(d.getTime() - tzOffsetMs);
  return local.toISOString().slice(0, 10);
}

export function getDirectorContextDate(_uiContext?: AssistantUiContext | null) {
  return getLocalISODate();
}

export function directorContextHasUsefulData(
  snapshot: DirectorContextSnapshot | null | undefined,
) {
  if (!snapshot) return false;

  const s = snapshot.signals;
  const facts = Array.isArray(snapshot.facts)
    ? snapshot.facts.filter(Boolean)
    : [];

  const hasSignals =
    Number(s?.expected_pax || 0) > 0 ||
    Number(s?.tasks_total || 0) > 0 ||
    Number(s?.departments_count || 0) > 0 ||
    Number(s?.coverage_ratio || 0) > 0 ||
    Number(s?.checkin_ratio || 0) > 0 ||
    !!s?.peak_window ||
    !!s?.briefing_excerpt;

  const nonGenericFacts = facts.some(
    (f) =>
      !String(f || "")
        .toLowerCase()
        .includes("seleziona ristorante e data") &&
      !String(f || "")
        .toLowerCase()
        .includes("contesto operativo non disponibile") &&
      !String(f || "")
        .toLowerCase()
        .includes("nessun dato operativo inserito"),
  );

  return hasSignals || nonGenericFacts;
}

export function compactDirectorContextForMeta(
  snapshot?: DirectorContextSnapshot | null,
) {
  if (!snapshot) return null;

  return {
    service_date: snapshot.service_date,
    horizon_minutes: snapshot.horizon_minutes,
    signals: {
      expected_pax: Number(snapshot.signals?.expected_pax || 0),
      tasks_total: Number(snapshot.signals?.tasks_total || 0),
      departments_count: Number(snapshot.signals?.departments_count || 0),
      coverage_ratio: Number(snapshot.signals?.coverage_ratio || 0),
      checkin_ratio: Number(snapshot.signals?.checkin_ratio || 0),
      peak_window: snapshot.signals?.peak_window || null,
      peak_in_minutes: snapshot.signals?.peak_in_minutes ?? null,
      briefing_excerpt: snapshot.signals?.briefing_excerpt || null,
    },
    facts_count: Array.isArray(snapshot.facts) ? snapshot.facts.length : 0,
    sections: {
      pre_service: snapshot.sections?.pre_service?.status || "missing",
      live_service: snapshot.sections?.live_service?.status || "missing",
      post_service: snapshot.sections?.post_service?.status || "missing",
    },
  };
}

function pctLabel(n: number | null | undefined) {
  const v = Number(n ?? 0);
  if (!Number.isFinite(v)) return "0%";
  return `${Math.round(v * 100)}%`;
}

export function buildDirectorContextText(
  snapshot?: DirectorContextSnapshot | null,
) {
  if (!directorContextHasUsefulData(snapshot)) return "";

  const s = snapshot!.signals;
  const sec = snapshot!.sections;

  const lines: string[] = [];
  const seenFacts = new Set<string>();

  const normalizeFact = (value: unknown) =>
    String(value || "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();

  const isGenericFact = (value: unknown) => {
    const f = normalizeFact(value);
    if (!f) return true;

    return (
      f.includes("seleziona ristorante e data") ||
      f.includes("contesto operativo non disponibile") ||
      f.includes("nessun dato operativo inserito")
    );
  };

  const pushSection = (title: string, items: unknown[], max = 4) => {
    const cleaned = items
      .map((x) => String(x || "").trim())
      .filter((x) => x.length > 0)
      .filter((x) => !isGenericFact(x))
      .filter((x) => {
        const key = normalizeFact(x);
        if (!key || seenFacts.has(key)) return false;
        seenFacts.add(key);
        return true;
      })
      .slice(0, max);

    if (!cleaned.length) return;

    lines.push(title);
    for (const item of cleaned) lines.push(`- ${item}`);
  };

  lines.push("CONTESTO_OPERATIVO_DEL_GIORNO");
  lines.push(`Data servizio: ${snapshot!.service_date}`);
  lines.push(`Orizzonte: ${snapshot!.horizon_minutes} minuti`);

  const signalLines: string[] = [];
  if (Number(s.expected_pax || 0) > 0) {
    signalLines.push(`Pax previsti: ${s.expected_pax}`);
  }
  if (Number(s.tasks_total || 0) > 0) {
    signalLines.push(`Service Orders attivi: ${s.tasks_total}`);
  }
  if (Number(s.departments_count || 0) > 0) {
    signalLines.push(`Reparti coinvolti: ${s.departments_count}`);
  }
  if (Number(s.coverage_ratio || 0) > 0) {
    signalLines.push(`Copertura pianificata: ${pctLabel(s.coverage_ratio)}`);
  }
  if (Number(s.checkin_ratio || 0) > 0) {
    signalLines.push(`Presenze registrate: ${pctLabel(s.checkin_ratio)}`);
  }
  if (s.peak_window) {
    signalLines.push(`Finestra di picco: ${s.peak_window}`);
  }
  if (
    typeof s.peak_in_minutes === "number" &&
    Number.isFinite(s.peak_in_minutes)
  ) {
    if (s.peak_in_minutes > 0) {
      signalLines.push(`Picco tra circa ${s.peak_in_minutes} minuti`);
    } else if (s.peak_in_minutes === 0) {
      signalLines.push("Picco in corso");
    } else {
      signalLines.push(
        `Picco iniziato da circa ${Math.abs(s.peak_in_minutes)} minuti`,
      );
    }
  }

  if (signalLines.length) {
    lines.push("SEGNALI_DEL_GIORNO");
    for (const x of signalLines) lines.push(`- ${x}`);
  }

  if (s.briefing_excerpt) {
    lines.push("BRIEFING");
    lines.push(`- ${String(s.briefing_excerpt).trim()}`);
  }

  pushSection("PRIMA_DEL_SERVIZIO", sec.pre_service?.facts ?? [], 4);
  pushSection("DURANTE_IL_SERVIZIO", sec.live_service?.facts ?? [], 4);
  pushSection("DOPO_IL_SERVIZIO", sec.post_service?.facts ?? [], 4);

  const extraFacts = Array.isArray(snapshot!.facts)
    ? snapshot!.facts
        .map((x) => String(x || "").trim())
        .filter((x) => x.length > 0)
        .filter((x) => !isGenericFact(x))
        .filter((x) => {
          const key = normalizeFact(x);
          if (!key || seenFacts.has(key)) return false;
          seenFacts.add(key);
          return true;
        })
        .slice(0, 6)
    : [];

  if (extraFacts.length) {
    lines.push("FATTI_OPERATIVI_EXTRA");
    for (const f of extraFacts) lines.push(`- ${f}`);
  }

  lines.push("USA_QUESTO_CONTESTO");
  lines.push(
    "- Usalo solo se aiuta davvero la risposta operativa o tutoriale del momento.",
  );
  lines.push("- Non inventare dati mancanti.");
  lines.push("- Non trasformare segnali parziali in certezze assolute.");
  lines.push("- Non citare numeri o stati non presenti sopra.");

  return lines.join("\n");
}

export async function fetchDirectorContextSoft(opts: {
  restaurantId?: string | null;
  serviceDate: string;
  horizonMinutes?: number;
}): Promise<DirectorContextSnapshot | null> {
  const restaurantId = String(opts.restaurantId || "").trim();
  const serviceDate = String(opts.serviceDate || "").trim();
  const horizonMinutes = Math.max(
    15,
    Math.min(360, Number(opts.horizonMinutes ?? 120) || 120),
  );

  if (!restaurantId || !serviceDate) return null;

  try {
    const req = new Request(
      `http://wepax.local/api/director2030/context?date=${encodeURIComponent(serviceDate)}&horizon=${horizonMinutes}`,
      {
        method: "GET",
        headers: {
          "x-tenant-id": restaurantId,
        },
      },
    );

    const res = await getDirector2030ContextRoute(req);

    if (!res || !("ok" in res) || !res.ok) {
      return null;
    }

    const json = (await res.json().catch(() => null)) as
      | DirectorContextSnapshot
      | null;
    if (!json || typeof json !== "object") return null;
    if (!json.signals || !json.sections) return null;

    return json;
  } catch (err) {
    console.warn("fetchDirectorContextSoft error (ignored):", err);
    return null;
  }
}