import { NextRequest, NextResponse } from "next/server";
import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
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
  return new Intl.NumberFormat("it-IT", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatMoneyText(value: number | null): string {
  const formatted = formatMoney(value);
  return formatted ? `${formatted} euro` : "n/d";
}

function cleanHumanNote(value: string | null | undefined): string {
  return String(value || "")
    .replace(/\bMANCANTE:\s*/gi, "")
    .replace(/\bDA_CONFERMARE_CONSULENTE\b/gi, "da confermare")
    .replace(/\s+/g, " ")
    .trim();
}

function compactCandidatePhrase(row: LaborInterviewBand): string {
  const text = cleanHumanNote(row.candidate_phrase);
  if (!text || /indicativamente siamo in questa fascia/i.test(text)) {
    return `Per ${row.hours_per_week.toFixed(0)} ore puoi stare su questa fascia. Il numero preciso si chiude sui dati personali e sul contratto finale.`;
  }
  return text;
}

function compactBoundary(row: LaborInterviewBand): string {
  const text = cleanHumanNote(row.not_to_promise_line);
  if (/non promettere il netto scritto in cedolino/i.test(text)) {
    return "Trattala come fascia indicativa, non come netto garantito in busta.";
  }
  return (
    text
      .replace(/^non promettere\b/i, "Non fissare")
      .replace(/prometti una fascia indicativa\.?$/i, "usa una fascia indicativa.") ||
    "Non fissare il netto esatto in busta: usa una fascia indicativa."
  );
}

function buildCsv(rows: LaborInterviewBand[]): string {
  const headers = [
    "livello",
    "ore_settimanali",
    "lordo_tabellare",
    "netto_basso",
    "netto_centro",
    "netto_alto",
    "costo_azienda_basso",
    "costo_azienda_centro",
    "costo_azienda_alto",
    "frase_colloquio",
    "attenzione",
  ];

  const lines = [
    headers.join(";"),
    ...rows.map((row) =>
      [
        row.level_code,
        row.hours_per_week.toFixed(0),
        formatMoney(row.gross_monthly_table),
        formatMoney(row.net_low_monthly),
        formatMoney(row.net_mid_monthly),
        formatMoney(row.net_high_monthly),
        formatMoney(row.employer_cost_low_monthly),
        formatMoney(row.employer_cost_mid_monthly),
        formatMoney(row.employer_cost_high_monthly),
        compactCandidatePhrase(row),
        compactBoundary(row),
      ]
        .map(csvEscape)
        .join(";"),
    ),
  ];

  return `\uFEFF${lines.join("\n")}`;
}

function p(text: string, bold = false): Paragraph {
  return new Paragraph({
    spacing: { after: 120 },
    children: [new TextRun({ text, bold })],
  });
}

function cell(text: string, bold = false): TableCell {
  return new TableCell({
    children: [p(text, bold)],
  });
}

function rangeCell(range: string, mid: string): TableCell {
  return new TableCell({
    children: [p(range), p(`Centro: ${mid}`)],
  });
}

function buildBandsTable(rows: LaborInterviewBand[]): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          cell("Ore", true),
          cell("Lordo tabellare", true),
          cell("Netto indicativo", true),
          cell("Costo azienda", true),
        ],
      }),
      ...rows.map(
        (row) =>
          new TableRow({
            children: [
              cell(`${row.hours_per_week.toFixed(0)} ore`),
              cell(formatMoneyText(row.gross_monthly_table)),
              rangeCell(
                `${formatMoneyText(row.net_low_monthly)} - ${formatMoneyText(row.net_high_monthly)}`,
                formatMoneyText(row.net_mid_monthly),
              ),
              rangeCell(
                `${formatMoneyText(row.employer_cost_low_monthly)} - ${formatMoneyText(row.employer_cost_high_monthly)}`,
                formatMoneyText(row.employer_cost_mid_monthly),
              ),
            ],
          }),
      ),
    ],
  });
}

async function buildDocx(args: {
  level: string;
  rows: LaborInterviewBand[];
}): Promise<Buffer> {
  const singleRow = args.rows.length === 1 ? args.rows[0] : null;
  const phraseRow = singleRow || args.rows[args.rows.length - 1];
  const subtitle = singleRow
    ? `Livello ${singleRow.level_code} - ${singleRow.hours_per_week.toFixed(0)} ore settimanali`
    : `Livello ${args.level} - confronto 20 / 30 / 40 ore`;

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            text: "Scheda colloquio assunzione",
          }),
          p(subtitle, true),
          p(
            "Questa scheda serve per parlare con il candidato con una fascia credibile. Non è una busta paga definitiva e non sostituisce contratto o conferma del consulente.",
          ),
          new Paragraph({ text: "" }),
          buildBandsTable(args.rows),
          new Paragraph({ text: "" }),
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            text: "Come parlarne al candidato",
          }),
          p(compactCandidatePhrase(phraseRow)),
          p(`Attenzione: ${compactBoundary(phraseRow)}`),
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            text: "Da verificare prima della chiusura",
          }),
          p(
            "Addizionali, detrazioni personali, INAIL, eventuali agevolazioni, distribuzione oraria e situazione del lavoratore possono spostare il netto e il costo finale.",
          ),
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
      const buffer = await buildDocx({ level, rows });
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

    const csv = buildCsv(rows);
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
