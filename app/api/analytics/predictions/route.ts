import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { history } = body as { history: any[] };

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENAI_API_KEY mancante" },
        { status: 500 },
      );
    }

    const last30 = history.slice(-30);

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

    const json = await res.json();

    const content =
      json.choices?.[0]?.message?.content ??
      "Nessuna previsione disponibile al momento.";

    return NextResponse.json({ text: content });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
