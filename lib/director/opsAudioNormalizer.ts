// lib/director/opsAudioNormalizer.ts
type Kind = "briefing" | "debrief";

type DirectorSignal = {
  source: "ops_audio";
  kind: Kind;
  key: string; // es: expected_pax, peak_window, top_risks...
  label: string; // testo umano
  severity?: "low" | "medium" | "high";
  payload?: any; // json compatto
};

function safeStr(v: any) {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}

function pickObj(v: any): Record<string, any> | null {
  return v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, any>)
    : null;
}

function pickArr(v: any): any[] {
  return Array.isArray(v) ? v : [];
}

export function normalizeOpsAudio(
  kind: Kind,
  jsonResult: unknown,
): DirectorSignal[] {
  const j = pickObj(jsonResult) || {};
  const signals: DirectorSignal[] = [];

  if (kind === "briefing") {
    const expectedPax = j["expected_pax"];
    if (typeof expectedPax === "number") {
      signals.push({
        source: "ops_audio",
        kind,
        key: "expected_pax",
        label: `Pax attesi: ${expectedPax}`,
        severity:
          expectedPax >= 200 ? "high" : expectedPax >= 120 ? "medium" : "low",
        payload: { expected_pax: expectedPax },
      });
    }

    const peak = pickObj(j["peak_window"]);
    const ps = safeStr(peak?.["start"]).trim();
    const pe = safeStr(peak?.["end"]).trim();
    if (ps || pe) {
      signals.push({
        source: "ops_audio",
        kind,
        key: "peak_window",
        label: `Picco: ${ps || "—"}–${pe || "—"}`,
        severity: "medium",
        payload: { start: ps || null, end: pe || null },
      });
    }

    const risks = pickArr(j["risks"])
      .map((r) => pickObj(r))
      .filter(Boolean) as Array<Record<string, any>>;

    if (risks.length) {
      const top = risks.slice(0, 3).map((r) => ({
        risk: safeStr(r["risk"]).trim(),
        mitigation: safeStr(r["mitigation"]).trim(),
      }));
      signals.push({
        source: "ops_audio",
        kind,
        key: "top_risks",
        label: `Rischi: ${
          top
            .map((t) => t.risk)
            .filter(Boolean)
            .join(" · ") || "—"
        }`,
        severity: "high",
        payload: { risks: top },
      });
    }

    const priorities = pickArr(j["priorities"])
      .map((x) => safeStr(x).trim())
      .filter(Boolean);
    if (priorities.length) {
      signals.push({
        source: "ops_audio",
        kind,
        key: "priorities",
        label: `Priorità: ${priorities.slice(0, 4).join(" · ")}`,
        severity: "medium",
        payload: { priorities: priorities.slice(0, 10) },
      });
    }

    return signals;
  }

  // debrief
  const issues = pickArr(j["issues"])
    .map((x) => pickObj(x))
    .filter(Boolean) as Array<Record<string, any>>;

  if (issues.length) {
    const top = issues.slice(0, 3).map((o) => ({
      issue: safeStr(o["issue"]).trim(),
      impact: safeStr(o["impact"]).trim(),
      cause: safeStr(o["cause"]).trim(),
      fix: safeStr(o["fix"]).trim(),
    }));
    signals.push({
      source: "ops_audio",
      kind,
      key: "issues",
      label: `Problemi: ${
        top
          .map((t) => t.issue)
          .filter(Boolean)
          .join(" · ") || "—"
      }`,
      severity: "high",
      payload: { issues: top },
    });
  }

  const actionItems = pickArr(j["action_items"])
    .map((x) => pickObj(x))
    .filter(Boolean) as Array<Record<string, any>>;

  if (actionItems.length) {
    const top = actionItems.slice(0, 4).map((a) => ({
      task: safeStr(a["task"]).trim(),
      owner: safeStr(a["owner"]).trim(),
      due: safeStr(a["due"]).trim(),
    }));
    signals.push({
      source: "ops_audio",
      kind,
      key: "action_items",
      label: `Azioni: ${
        top
          .map((t) => t.task)
          .filter(Boolean)
          .join(" · ") || "—"
      }`,
      severity: "medium",
      payload: { action_items: top },
    });
  }

  const metrics = pickObj(j["metrics"]) || {};
  const pax = metrics["pax"];
  if (typeof pax === "number") {
    signals.push({
      source: "ops_audio",
      kind,
      key: "debrief_pax",
      label: `Pax servizio: ${pax}`,
      severity: pax >= 200 ? "high" : pax >= 120 ? "medium" : "low",
      payload: { pax },
    });
  }

  return signals;
}
