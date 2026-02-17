import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import {
  checkInTable,
  checkOutTable,
  updateTableStatus,
  isExtendedStay,
} from "@/lib/supabase-tables";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonNoStore(body: any, status: number = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

function getCookieFromHeader(
  cookieHeader: string | null,
  name: string,
): string | null {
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

function makeUserClientFromReq(req: NextRequest) {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "";
  const anon =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    "";
  if (!url || !anon) return null;

  const token = getCookieFromHeader(req.headers.get("cookie"), "auth-token");

  // If no token, user-client cannot auth; return null and let caller decide fallback
  if (!token) return null;

  return createClient(url, anon, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        apikey: anon,
        Authorization: `Bearer ${token}`,
      },
    },
  });
}

// POST /api/occupancy/checkin
export async function POST(req: NextRequest) {
  try {
    const { tableId, reservationId, customerName, guestsCount, areaId } =
      await req.json();

    // Validazione
    if (!tableId || !reservationId) {
      return jsonNoStore(
        { ok: false, error: "Dati mancanti: tableId, reservationId" },
        400,
      );
    }

    const sbUser = makeUserClientFromReq(req);

    if (!sbUser) {
      // enterprise: fail-closed (no token => no mutate)
      return jsonNoStore(
        { ok: false, error: "Non autenticato (auth-token mancante)" },
        401,
      );
    }

    // Esegui check-in (RLS-safe)
    const { table, error } = await checkInTable(
      tableId,
      reservationId,
      guestsCount || 0,
      sbUser,
    );

    if (error) {
      return jsonNoStore({ ok: false, error: "Errore durante check-in" }, 500);
    }

    // Aggiorna status prenotazione (prefer user-client; fallback admin se necessario)
    {
      const nowIso = new Date().toISOString();

      const { error: updUserErr } = await sbUser
        .from("reservations")
        .update({ status: "checkedin", check_in_at: nowIso })
        .eq("id", reservationId);

      if (updUserErr) {
        // fallback best-effort: admin (solo se presente)
        const sbAdmin = supabaseAdmin();
        if (sbAdmin) {
          const { error: updAdminErr } = await sbAdmin
            .from("reservations")
            .update({ status: "checkedin", check_in_at: nowIso })
            .eq("id", reservationId);

          if (updAdminErr) {
            console.error("Errore aggiornamento prenotazione:", updAdminErr);
          }
        } else {
          console.error("Errore aggiornamento prenotazione:", updUserErr);
        }
      }
    }

    // Usa customerName/areaId (se presenti) per messaggio + log utile
    const safeName =
      typeof customerName === "string" ? customerName.trim() : "";
    const who = safeName ? ` (${safeName})` : "";
    const where = areaId ? ` · Area: ${String(areaId)}` : "";

    console.log(
      "[occupancy/checkin]",
      JSON.stringify({
        tableId,
        tableNumber: (table as any)?.table_number ?? null,
        reservationId,
        guestsCount: guestsCount || 0,
        customerName: safeName || null,
        areaId: areaId ?? null,
      }),
    );

    return jsonNoStore({
      ok: true,
      success: true,
      table,
      message: `Check-in completato per tavolo ${(table as any)?.table_number}${who}${where}`,
    });
  } catch (error) {
    console.error("Errore API check-in:", error);
    return jsonNoStore({ ok: false, error: "Errore server" }, 500);
  }
}

// =====================================================

// PUT /api/occupancy/checkout
export async function PUT(req: NextRequest) {
  try {
    const { tableId, reservationId } = await req.json();

    if (!tableId) {
      return jsonNoStore({ ok: false, error: "tableId mancante" }, 400);
    }

    const sbUser = makeUserClientFromReq(req);
    if (!sbUser) {
      return jsonNoStore(
        { ok: false, error: "Non autenticato (auth-token mancante)" },
        401,
      );
    }

    // Esegui check-out (RLS-safe)
    const { table, error } = await checkOutTable(tableId, sbUser);

    if (error) {
      return jsonNoStore({ ok: false, error: "Errore durante check-out" }, 500);
    }

    // Aggiorna status prenotazione a 'completed' (prefer user-client; fallback admin)
    if (reservationId) {
      const nowIso = new Date().toISOString();

      const { error: updUserErr } = await sbUser
        .from("reservations")
        .update({ status: "completed", check_out_at: nowIso })
        .eq("id", reservationId);

      if (updUserErr) {
        const sbAdmin = supabaseAdmin();
        if (sbAdmin) {
          const { error: updAdminErr } = await sbAdmin
            .from("reservations")
            .update({ status: "completed", check_out_at: nowIso })
            .eq("id", reservationId);

          if (updAdminErr) {
            console.error(
              "Errore aggiornamento prenotazione (checkout):",
              updAdminErr,
            );
          }
        } else {
          console.error(
            "Errore aggiornamento prenotazione (checkout):",
            updUserErr,
          );
        }
      }
    }

    return jsonNoStore({
      ok: true,
      success: true,
      table,
      message: `Check-out completato per tavolo ${(table as any)?.table_number}`,
    });
  } catch (error) {
    console.error("Errore API check-out:", error);
    return jsonNoStore({ ok: false, error: "Errore server" }, 500);
  }
}

// =====================================================

// PATCH /api/occupancy/status
export async function PATCH(req: NextRequest) {
  try {
    const { tableId, status, checkInTime } = await req.json();

    if (!tableId || !status) {
      return jsonNoStore({ ok: false, error: "Dati mancanti" }, 400);
    }

    const sbUser = makeUserClientFromReq(req);
    if (!sbUser) {
      return jsonNoStore(
        { ok: false, error: "Non autenticato (auth-token mancante)" },
        401,
      );
    }

    // Verifica se è permanenza prolungata
    if (checkInTime && isExtendedStay(checkInTime)) {
      const { table, error } = await updateTableStatus(
        tableId,
        "extended_stay",
        undefined,
        sbUser,
      );
      if (error) throw error;
      return jsonNoStore({ ok: true, success: true, table });
    }

    // Aggiorna status normale
    const { table, error } = await updateTableStatus(
      tableId,
      status as any,
      undefined,
      sbUser,
    );

    if (error) {
      return jsonNoStore(
        { ok: false, error: "Errore aggiornamento status" },
        500,
      );
    }

    return jsonNoStore({
      ok: true,
      success: true,
      table,
      message: `Status tavolo aggiornato a ${status}`,
    });
  } catch (error) {
    console.error("Errore API status:", error);
    return jsonNoStore({ ok: false, error: "Errore server" }, 500);
  }
}
