import { NextResponse } from "next/server";
import { buildCockpitLiveSnapshot } from "@/lib/realtime/realtime-cockpit";

export const dynamic = "force-dynamic";

function noStoreJson(body: any, init?: { status?: number }) {
  const res = NextResponse.json(body, init);
  res.headers.set("Cache-Control", "no-store, max-age=0");
  res.headers.set("Pragma", "no-cache");
  return res;
}

function safeLower(v: unknown): string {
  return String(v ?? "").trim().toLowerCase();
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);

    const restaurantId = (body?.restaurantId ??
      body?.restaurant_id ??
      null) as string | null;

    const clientSnapshot = body?.snapshot;

    if (!restaurantId) {
      return noStoreJson(
        { ok: false, error: "restaurantId mancante" },
        { status: 400 },
      );
    }

    const serverSnapshot = await buildCockpitLiveSnapshot({
      date: clientSnapshot?.date,
      restaurantId,
    });

    const global = serverSnapshot.global;
    const tables = serverSnapshot.liveTables || [];
    const serviceQueue = serverSnapshot.serviceQueue || [];
    const checkinFeed = serverSnapshot.checkinFeed || [];

    const occupied = tables.filter((t: any) => safeLower(t.status).includes("occ"));

    const longOccupied = occupied.filter((t: any) => {
      const mins = t.minutesOccupied ?? 0;
      return mins >= 90;
    });

    const delayedService = serviceQueue.filter(
      (s: any) => (s.waitingMinutes ?? 0) >= 15,
    );

    const totalReservations = global.totalReservations ?? checkinFeed.length;
    const totalPax = global.totalPax ?? null;
    const arrivedPax = global.arrivedPax ?? null;
    const inHousePax = global.inHousePax ?? null;

    const lines: string[] = [];

    lines.push("## Analisi IA del Centro Controllo");
    lines.push("");
    lines.push(
      `Data: ${serverSnapshot.date} · Fascia più carica: ${
        global.busiestSlot || "n/d"
      }`,
    );
    lines.push("");

    lines.push("### Panoramica numerica");
    lines.push(
      `- Prenotazioni totali: ${totalReservations}${
        totalPax != null ? ` (${totalPax} pax)` : ""
      }`,
    );
    if (arrivedPax != null) {
      lines.push(`- Pax arrivati: ${arrivedPax}`);
    }
    if (inHousePax != null) {
      lines.push(`- Pax attualmente in sala: ${inHousePax}`);
    }
    lines.push(`- Tavoli occupati: ${occupied.length}/${tables.length}`);
    lines.push("");

    lines.push("### Tavoli in ritardo");
    if (longOccupied.length === 0) {
      lines.push(
        "- Nessun tavolo oltre i 90 minuti di permanenza, situazione sotto controllo.",
      );
    } else {
      lines.push(
        `- Tavoli oltre i 90 minuti: ${longOccupied.length} (possibile rallentamento del turnover).`,
      );
      lines.push(
        "- Priorità: valuta pre-conto o chiusura gentile sui tavoli più lenti.",
      );

      const top = longOccupied
        .slice()
        .sort(
          (a: any, b: any) =>
            (b.minutesOccupied ?? 0) - (a.minutesOccupied ?? 0),
        )
        .slice(0, 5);

      for (const t of top) {
        const mins = t.minutesOccupied ?? 0;

        // 2030 hardening: non dipendere da campi “privati” non presenti nello snapshot pubblico.
        // Usiamo i campi già esposti dal motore realtime: guest_name / guest_pax.
        const name = (t.guest_name as string | null) || "Ospite";
        const paxNum =
          typeof t.guest_pax === "number" && Number.isFinite(t.guest_pax)
            ? t.guest_pax
            : null;
        const paxText = paxNum && paxNum > 0 ? `${paxNum} pax` : "n/d";

        lines.push(
          `- Tavolo ${t.table_number ?? "n/d"}: ${mins} min · ${name} (${paxText})`,
        );
      }
    }
    lines.push("");

    lines.push("### Service queue (tavoli fully seated)");
    if (delayedService.length === 0) {
      lines.push(
        "- Nessun tavolo fully seated in attesa oltre 15 minuti, flusso servizio ok.",
      );
    } else {
      lines.push(
        `- Tavoli in attesa servizio oltre 15 minuti: ${delayedService.length}.`,
      );
      const topQ = delayedService
        .slice()
        .sort(
          (a: any, b: any) =>
            (b.waitingMinutes ?? 0) - (a.waitingMinutes ?? 0),
        )
        .slice(0, 5);

      for (const q of topQ) {
        const mins = q.waitingMinutes ?? 0;
        const name = q.name || "Ospite";
        let paxText = "n/d";

        if (q.pax != null) {
          const paxNum = Number(q.pax);
          if (!Number.isNaN(paxNum) && paxNum > 0) {
            paxText = `${paxNum} pax`;
          }
        }

        lines.push(
          `- Tavolo ${q.tableNumber}: ${mins} min fully seated · ${name} (${paxText})`,
        );
      }
    }
    lines.push("");

    lines.push("### Azioni consigliate");
    if (longOccupied.length > 0) {
      lines.push(
        "- Pianifica pre-conto sui tavoli oltre i 90 minuti per liberare coperti chiave.",
      );
    } else {
      lines.push(
        "- Mantieni il ritmo attuale: i tempi di permanenza sono entro range accettabili.",
      );
    }

    if (delayedService.length > 0) {
      lines.push(
        "- Coordina sala e cucina sui tavoli fully seated con attesa lunga per ridurre percezione di ritardo.",
      );
    }

    if (global.waitingPax && global.waitingPax > 0) {
      lines.push(
        `- Gestisci la lista d'attesa (${global.waitingPax} pax) sincronizzando liberazione tavoli e nuovi ingressi.`,
      );
    }

    const analysis = lines.join("\n");

    return noStoreJson({ ok: true, analysis });
  } catch (err: any) {
    console.error("cockpit/ai-analysis error:", err);
    return noStoreJson(
      { ok: false, error: err?.message || "Errore analisi IA" },
      { status: 500 },
    );
  }
}