// app/api/docs-sync/route.ts
import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import fs from "node:fs";
import path from "node:path";
import { supabase } from "@/lib/supabaseClient";

export const runtime = "nodejs"; // obbligatorio per usare fs

// -----------------------------
//  Groq init
// -----------------------------
const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

// Scansioniamo solo cartelle "sicure"
const INCLUDED_DIRS = ["app", "components", "lib"];
const VALID_EXT = [".ts", ".tsx", ".js", ".jsx"];

// -----------------------------
//  HELPER: cartelle da escludere
// -----------------------------
function isExcludedDir(p: string) {
  const lower = p.toLowerCase();
  return (
    lower.includes("node_modules") ||
    lower.includes(".next") ||
    lower.includes(".git") ||
    lower.includes("supabase/functions") ||
    lower.includes(".vercel")
  );
}

// -----------------------------
//  HELPER: cammina nelle directory
// -----------------------------
function collectFiles(rootDir: string): string[] {
  const results: string[] = [];

  function walk(current: string) {
    if (isExcludedDir(current)) return;

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);

      if (entry.isDirectory()) {
        walk(fullPath);
      } else {
        const ext = path.extname(entry.name).toLowerCase();
        if (VALID_EXT.includes(ext)) {
          results.push(fullPath);
        }
      }
    }
  }

  for (const dir of INCLUDED_DIRS) {
    const full = path.join(rootDir, dir);
    if (fs.existsSync(full)) {
      walk(full);
    }
  }

  return results;
}

// -----------------------------
//  HELPER: spezza testo in chunk
// -----------------------------
function chunkText(text: string, maxLength = 12000): string[] {
  const chunks: string[] = [];
  let current = "";

  const lines = text.split("\n");
  for (const line of lines) {
    if ((current + "\n" + line).length > maxLength) {
      if (current.trim().length > 0) chunks.push(current);
      current = line;
    } else {
      current += "\n" + line;
    }
  }

  if (current.trim().length > 0) {
    chunks.push(current);
  }

  return chunks;
}

// -----------------------------
//  SYSTEM PROMPT
// -----------------------------
const SYSTEM_PROMPT = `
Sei il generatore di documentazione interna per il gestionale ristoranti "Reservio / Solstitium".

Compito:
- Leggi il codice fornito (Next.js, componenti React, Supabase, JS della piantina, API).
- Genera documentazione in ITALIANO, pensata per ristoratori e staff.
- Spiega COSA FA il modulo, DOVE si trova nel menu e COME si usa nella pratica.
- Usa uno stile tipo manuale interno: titoli brevi, paragrafi chiari, elenchi puntati.
- Non riscrivere il codice, ma spiega il comportamento e i flussi.
`;

// -----------------------------
//  POST: rigenera documentazione
// -----------------------------
export async function POST() {
  try {
    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json(
        {
          ok: false,
          error: "GROQ_API_KEY mancante in .env.local",
        },
        { status: 200 }
      );
    }

    const rootDir = process.cwd();

    // 1) raccolgo i file
    const files = collectFiles(rootDir);

    if (!files.length) {
      return NextResponse.json(
        {
          ok: false,
          error: "Nessun file trovato nelle cartelle app/components/lib.",
        },
        { status: 200 }
      );
    }

    // 2) concateno in un mega testo
    let allText = "";
    for (const fullPath of files) {
      let content: string;
      try {
        content = fs.readFileSync(fullPath, "utf-8");
      } catch {
        continue;
      }
      if (!content.trim()) continue;

      const relPath = path.relative(rootDir, fullPath);
      allText += `\n\n===== FILE: ${relPath} =====\n\n`;
      allText += content;
    }

    if (!allText.trim()) {
      return NextResponse.json(
        {
          ok: false,
          error: "Non c'è contenuto utile da inviare al modello.",
        },
        { status: 200 }
      );
    }

    // 3) chunk per Groq (limito anche il numero per sicurezza)
    const chunks = chunkText(allText, 12000).slice(0, 12); // max 12 chunk per ora
    const summaries: string[] = [];

    for (let i = 0; i < chunks.length; i++) {
      const userPrompt = `
Sto sviluppando un gestionale ristoranti (prenotazioni, analytics, piantina, AI assistant).
Questo è un sottoinsieme di file del codice sorgente (chunk ${i + 1} di ${
        chunks.length
      }).

Genera una SEZIONE di manuale operativo in italiano che descriva
le funzionalità emerse in questo blocco. Non serve coprire tutto se è troppo,
ma concentrati sugli elementi più importanti per l'operatività quotidiana.

CODICE:

${chunks[i]}
      `.trim();

      try {
        const chat = await groq.chat.completions.create({
          model: "llama-3.1-70b-versatile",
          temperature: 0.3,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
        });

        const summary = chat.choices[0]?.message?.content?.trim();
        if (summary) summaries.push(summary);
      } catch (err: any) {
        console.error("Errore Groq su chunk", i, err);
        summaries.push(
          `Sezione ${i + 1}: errore nella generazione automatica (${String(
            err?.message ?? err
          )}).`
        );
      }
    }

    if (!summaries.length) {
      return NextResponse.json(
        {
          ok: false,
          error: "Nessuna risposta utile dal modello Groq.",
        },
        { status: 200 }
      );
    }

    // 4) cancello vecchie AUTO:*
    const { error: delErr } = await supabase
      .from("ai_docs")
      .delete()
      .ilike("section", "AUTO:%");

    if (delErr) {
      console.error("Errore cancellazione ai_docs:", delErr);
      // non blocco tutto, ma lo segnalo
    }

    // 5) inserisco nuove sezioni
    const rows = summaries.map((content, idx) => ({
      title: `Documentazione automatica – blocco ${idx + 1}`,
      section: `AUTO: Codice applicazione (${idx + 1}/${summaries.length})`,
      content,
    }));

    const { error: insertErr } = await supabase.from("ai_docs").insert(rows);

    if (insertErr) {
      console.error("Errore inserimento ai_docs:", insertErr);
      return NextResponse.json(
        {
          ok: false,
          error:
            "Errore nel salvataggio della documentazione in ai_docs: " +
            String(insertErr.message ?? insertErr),
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        message: "Documentazione rigenerata con successo.",
        files_scanned: files.length,
        chunks: chunks.length,
        docs_inserted: rows.length,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("DOCS-SYNC ERROR:", err);
    // ⚠️ NESSUN 500: rispondo comunque 200 con ok:false
    return NextResponse.json(
      {
        ok: false,
        error: "Errore interno docs-sync: " + String(err?.message ?? err),
      },
      { status: 200 }
    );
  }
}

// GET di test
export async function GET() {
  return NextResponse.json({
    ok: true,
    message:
      "Endpoint /api/docs-sync attivo. Usa POST per rigenerare la documentazione.",
  });
}
