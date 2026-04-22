import { NextRequest, NextResponse } from "next/server";
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

type LaborInterviewBand = {
  level_code: string;
  hours_per_week: number;
  gross_monthly_table: number | null;
  net_low_monthly: number | null;
  net_mid_monthly: number | null;
  net_high_monthly: number | null;
  employer_cost_low_monthly: number | null;
  employer_cost_mid_monthly: number | null;
  employer_cost_high_monthly: number | null;
  confidence: string;
  candidate_phrase: string | null;
  not_to_promise_line: string | null;
};

function getBearer(req: NextRequest): string | null {
  const header = req.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1] || null;
}

function cleanFilenamePart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function csvEscape(value: unknown): string {
  const text = String(value ?? "");
  if (/[;"\n\r]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

function formatMoney(value: number | null): string {
  if (typeof value !== "number" || Number.isNaN(value)) return "";
  return value.toFixed(2);
}

function formatMoneyText(value: number | null): string {
  const formatted = formatMoney(value);
  return formatted ? `${formatted} euro` : "n/d";
}

function buildCsv(args: {
  restaurantId: string;
  level: string;
  rows: LaborInterviewBand[];
}): string {
  const headers = [
    "restaurant_id",
    "level_code",
    "hours_per_week",
    "gross_monthly_table",
    "net_low_monthly",
    "net_mid_monthly",
    "net_high_monthly",
    "employer_cost_low_monthly",
    "employer_cost_mid_monthly",
    "employer_cost_high_monthly",
    "confidence",
    "candidate_phrase",
    "not_to_promise_line",
  ];

  const lines = [
    headers.join(";"),
    ...args.rows.map((row) =>
      [
        args.restaurantId,
        row.level_code,
        row.hours_per_week.toFixed(2),
        formatMoney(row.gross_monthly_table),
        formatMoney(row.net_low_monthly),
        formatMoney(row.net_mid_monthly),
        formatMoney(row.net_high_monthly),
        formatMoney(row.employer_cost_low_monthly),
        formatMoney(row.employer_cost_mid_monthly),
        formatMoney(row.employer_cost_high_monthly),
        row.confidence,
        row.candidate_phrase || "",
        row.not_to_promise_line || "",
      ]
        .map(csvEscape)
        .join(";"),
    ),
  ];

  return `\uFEFF${lines.join("\n")}`;
}

function bandParagraph(row: LaborInterviewBand): Paragraph[] {
  return [
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      text: `Livello ${row.level_code} - ${row.hours_per_week.toFixed(0)} ore`,
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Lordo tabellare: ${formatMoneyText(row.gross_monthly_table)}`,
        }),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Netto indicativo: ${formatMoneyText(row.net_low_monthly)} - ${formatMoneyText(row.net_high_monthly)}; centro fascia ${formatMoneyText(row.net_mid_monthly)}`,
        }),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Costo azienda indicativo: ${formatMoneyText(row.employer_cost_low_monthly)} - ${formatMoneyText(row.employer_cost_high_monthly)}; centro fascia ${formatMoneyText(row.employer_cost_mid_monthly)}`,
        }),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: row.candidate_phrase || "Indicativamente siamo in questa fascia.",
        }),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({
          bold: true,
          text: "Limite da non promettere: ",
        }),
        new TextRun(row.not_to_promise_line || "Non promettere il netto scritto in cedolino."),
      ],
    }),
    new Paragraph({ text: "" }),
  ];
}

async function buildDocx(args: {
  restaurantId: string;
  level: string;
  rows: LaborInterviewBand[];
}): Promise<Buffer> {
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            text: "Scheda assunzione da colloquio",
          }),
          new Paragraph({
            text: `Ristorante: ${args.restaurantId}`,
          }),
          new Paragraph({
            text: `Livello richiesto: ${args.level}`,
          }),
          new Paragraph({
            text: "Uso: fascia pratica da colloquio. Non e un cedolino definitivo e non sostituisce il contratto finale.",
          }),
          new Paragraph({ text: "" }),
          ...args.rows.flatMap(bandParagraph),
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            text: "Nota operativa",
          }),
          new Paragraph({
            text: "Le fasce possono variare per addizionali, detrazioni, INAIL, agevolazioni, contratto finale, distribuzione oraria e situazione personale del lavoratore.",
          }),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}

export async function GET(req: NextRequest) {
  try {
    const token = getBearer(req);
    if (!token) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const sb = supabaseAdmin();
    if (!sb) {
      return NextResponse.json(
        { ok: false, error: "Supabase admin not configured" },
        { status: 503 },
      );
    }

    const { data: userRes, error: userErr } = await sb.auth.getUser(token);
    const userId = userRes?.user?.id;
    if (userErr || !userId) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const restaurantId = (searchParams.get("restaurantId") || "").trim();
    const level = (searchParams.get("level") || "").trim().toLowerCase();
    const hoursRaw = (searchParams.get("hours") || "").trim();
    const format = (searchParams.get("format") || "csv").trim().toLowerCase();

    if (!restaurantId || !level) {
      return NextResponse.json(
        { ok: false, error: "restaurantId and level are required" },
        { status: 400 },
      );
    }

    if (format !== "csv" && format !== "docx") {
      return NextResponse.json({ ok: false, error: "Unsupported format" }, { status: 400 });
    }

    const { data: member, error: memberErr } = await sb
      .from("restaurant_members")
      .select("role")
      .eq("restaurant_id", restaurantId)
      .eq("user_id", userId)
      .maybeSingle();

    if (memberErr || !member) {
      return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }

    let query = sb
      .from("v_nora_labor_interview_bands")
      .select(
        "level_code,hours_per_week,gross_monthly_table,net_low_monthly,net_mid_monthly,net_high_monthly,employer_cost_low_monthly,employer_cost_mid_monthly,employer_cost_high_monthly,confidence,candidate_phrase,not_to_promise_line",
      )
      .eq("level_code", level)
      .order("hours_per_week", { ascending: true });

    if (hoursRaw) {
      const hours = Number(hoursRaw);
      if (!Number.isFinite(hours) || hours <= 0) {
        return NextResponse.json({ ok: false, error: "Invalid hours" }, { status: 400 });
      }
      query = query.eq("hours_per_week", hours);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ ok: false, error: "Export failed" }, { status: 500 });
    }

    const rows = ((data || []) as LaborInterviewBand[]).map((row) => ({
      ...row,
      hours_per_week: Number(row.hours_per_week),
      gross_monthly_table:
        row.gross_monthly_table === null ? null : Number(row.gross_monthly_table),
      net_low_monthly:
        row.net_low_monthly === null ? null : Number(row.net_low_monthly),
      net_mid_monthly:
        row.net_mid_monthly === null ? null : Number(row.net_mid_monthly),
      net_high_monthly:
        row.net_high_monthly === null ? null : Number(row.net_high_monthly),
      employer_cost_low_monthly:
        row.employer_cost_low_monthly === null
          ? null
          : Number(row.employer_cost_low_monthly),
      employer_cost_mid_monthly:
        row.employer_cost_mid_monthly === null
          ? null
          : Number(row.employer_cost_mid_monthly),
      employer_cost_high_monthly:
        row.employer_cost_high_monthly === null
          ? null
          : Number(row.employer_cost_high_monthly),
    }));

    if (!rows.length) {
      return NextResponse.json({ ok: false, error: "No reviewed band found" }, { status: 404 });
    }

    const suffix = [
      cleanFilenamePart(level),
      hoursRaw ? `${cleanFilenamePart(hoursRaw)}h` : "fasce",
    ]
      .filter(Boolean)
      .join("_");

    if (format === "docx") {
      const buffer = await buildDocx({ restaurantId, level, rows });
      return new NextResponse(buffer as BodyInit, {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition": `attachment; filename="scheda_assunzione_${suffix}.docx"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const csv = buildCsv({ restaurantId, level, rows });
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="scheda_assunzione_${suffix}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error: any) {
    console.error("labor interview export error:", error);
    return NextResponse.json(
      { ok: false, error: error?.message || "Server error" },
      { status: 500 },
    );
  }
}
