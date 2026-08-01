import { NextRequest, NextResponse } from "next/server";

import { authorizeRestaurantRequest } from "@/lib/server/restaurant-request-auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const restaurantId = String(body?.restaurant_id || "").trim();
    if (!restaurantId) {
      return NextResponse.json({ error: "Ristorante richiesto" }, { status: 400 });
    }

    const authorization = await authorizeRestaurantRequest(req, restaurantId);
    if (!authorization.ok) {
      return NextResponse.json(
        { error: authorization.error },
        { status: authorization.status },
      );
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Previsioni non configurate" },
        { status: 503 },
      );
    }

    const historyQuery = await authorization.database
      .from("analytics_daily_summary")
      .select("date,total_guests,total_reservations,peak_guests,peak_hour")
      .eq("restaurant_id", restaurantId)
      .order("date", { ascending: false })
      .limit(30);
    if (historyQuery.error) {
      console.error("analytics predictions history failed", {
        code: historyQuery.error.code,
      });
      return NextResponse.json(
        { error: "Storico non disponibile" },
        { status: 502 },
      );
    }

    const last30 = [...(historyQuery.data || [])].reverse();

    const prompt = `
Sei un analista per un ristorante.
Ti passo gli ultimi giorni di storico (data, ospiti, prenotazioni, ora di picco).

Dati:
${last30
  .map(
    (r) =>
      `- ${r.date}: ${r.total_guests} ospiti, ${r.total_reservations} prenotazioni, picco ${r.peak_guests} ospiti alle ${r.peak_hour}`,
  )
  .join("\n")}

Dammi:
1) Previsione sintetica per i prossimi 7 giorni (tendenza: su/giù/stabile)
2) Giornate critiche da presidiare
3) Consigli operativi brevi (max 5 bullet).
Rispondi in italiano, stile operativo, concreto.
`;

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        messages: [
          {
            role: "system",
            content: "Sei un assistente per analisi ristoranti.",
          },
          { role: "user", content: prompt },
        ],
        temperature: 0.4,
      }),
    });

    if (!res.ok) {
      console.error("analytics predictions provider failed", { status: res.status });
      return NextResponse.json(
        { error: "Previsioni non disponibili" },
        { status: 502 },
      );
    }

    const json = await res.json();

    const content =
      json.choices?.[0]?.message?.content ??
      "Nessuna previsione disponibile al momento.";

    return NextResponse.json({ text: content });
  } catch (err: any) {
    console.error("analytics predictions failed", { code: err?.code || "unknown" });
    return NextResponse.json(
      { error: "Previsioni non disponibili" },
      { status: 500 },
    );
  }
}
