"use client";

type HaccpDeliveryLike = {
  id: string;
  department_id: string;
  staff_id: string | null;
  status: string;
  submitted_at: string | null;
  meta: Record<string, unknown>;
};

type DispatchStructuredSection = {
  title: string;
  values: string[];
};

type DispatchStructuredResponse = {
  summary: string | null;
  sections: DispatchStructuredSection[];
};

function pillClasses(tone: "emerald" | "slate") {
  switch (tone) {
    case "emerald":
      return "border-emerald-400/20 bg-emerald-500/15 text-emerald-200";
    case "slate":
    default:
      return "border-white/10 bg-white/5 text-white/70";
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function asTrimmedString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function collectStructuredStrings(value: unknown): string[] {
  if (typeof value === "string") {
    const clean = value.trim();
    return clean ? [clean] : [];
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return [String(value)];
  }

  if (Array.isArray(value)) {
    return value.flatMap((entry) => collectStructuredStrings(entry));
  }

  if (isPlainObject(value)) {
    return Object.values(value).flatMap((entry) => collectStructuredStrings(entry));
  }

  return [];
}

function extractResponseBucket(meta: Record<string, unknown>) {
  const directCandidates = [
    meta.response,
    meta.responses,
    meta.submission,
    meta.submitted_payload,
    meta.payload,
    meta.answers,
    meta.form,
    meta.report,
  ];

  for (const candidate of directCandidates) {
    if (isPlainObject(candidate)) return candidate;
  }

  const reply = isPlainObject(meta.reply) ? meta.reply : null;
  if (reply) {
    const structuredSections = isPlainObject(reply.structured_sections)
      ? reply.structured_sections
      : null;

    if (structuredSections) {
      return {
        summary: asTrimmedString(reply.summary),
        final_summary: asTrimmedString(reply.summary),
        outcome: asTrimmedString(reply.outcome),
        final_outcome: asTrimmedString(reply.outcome),
        notes: asTrimmedString(reply.notes),
        followup_note: asTrimmedString(reply.followup_note),
        followup_requested: reply.followup_requested,
        override_requested: reply.override_requested,
        temperature: structuredSections.temperature,
        cleaning: structuredSections.cleaning,
        contamination: structuredSections.contamination,
        labeling: structuredSections.labeling,
        storage: structuredSections.storage,
      } satisfies Record<string, unknown>;
    }
  }

  const dispatch = isPlainObject(meta.dispatch) ? meta.dispatch : null;
  const nestedCandidates = [
    dispatch?.response,
    dispatch?.responses,
    dispatch?.submission,
    dispatch?.submitted_payload,
    dispatch?.payload,
    dispatch?.answers,
    dispatch?.form,
    dispatch?.report,
  ];

  for (const candidate of nestedCandidates) {
    if (isPlainObject(candidate)) return candidate;
  }

  return null;
}

function buildDispatchStructuredResponse(
  meta: Record<string, unknown>,
): DispatchStructuredResponse | null {
  const bucket = extractResponseBucket(meta);
  if (!bucket) return null;

  const titleMap: Array<[string, string]> = [
    ["temperatures", "Temperature reparto"],
    ["temperature_checks", "Temperature reparto"],
    ["temperature", "Temperature reparto"],
    ["cleaning", "Pulizie e sanificazioni"],
    ["sanifications", "Pulizie e sanificazioni"],
    ["sanitization", "Pulizie e sanificazioni"],
    ["contaminations", "Contaminazioni"],
    ["contamination", "Contaminazioni"],
    ["labelling", "Etichettatura"],
    ["labeling", "Etichettatura"],
    ["labels", "Etichettatura"],
    ["storage", "Conservazione"],
    ["preservation", "Conservazione"],
    ["corrective_actions", "Note correttive"],
    ["corrective_action", "Note correttive"],
    ["followup_note", "Nota follow-up"],
    ["notes", "Note reparto"],
    ["summary", "Riepilogo reparto"],
    ["final_summary", "Riepilogo reparto"],
    ["final_outcome", "Esito finale reparto"],
    ["outcome", "Esito finale reparto"],
  ];

  const sections: DispatchStructuredSection[] = [];

  for (const [key, title] of titleMap) {
    const values = collectStructuredStrings(bucket[key]);
    if (values.length > 0) {
      sections.push({
        title,
        values: Array.from(new Set(values)),
      });
    }
  }

  const fallbackEntries = Object.entries(bucket).filter(
    ([key]) => !titleMap.some(([mappedKey]) => mappedKey === key),
  );

  for (const [key, value] of fallbackEntries) {
    const values = collectStructuredStrings(value);
    if (values.length > 0) {
      sections.push({
        title: key.replaceAll("_", " ").replace(/\b\w/g, (char) => char.toUpperCase()),
        values: Array.from(new Set(values)),
      });
    }
  }

  const summary =
    asTrimmedString(bucket.summary) ??
    asTrimmedString(bucket.final_summary) ??
    asTrimmedString(bucket.outcome) ??
    asTrimmedString(bucket.final_outcome) ??
    null;

  if (!summary && sections.length === 0) return null;

  return { summary, sections };
}

type Props = {
  recentDispatches: HaccpDeliveryLike[];
  departmentNameById: Record<string, string>;
  staffNameById: Record<string, string>;
};

export default function HaccpStructuredDispatchResponsesCard({
  recentDispatches,
  departmentNameById,
  staffNameById,
}: Props) {
  const structuredDispatchResponses = recentDispatches
    .filter((row) => row.status === "submitted")
    .map((row) => ({
      row,
      response: buildDispatchStructuredResponse(row.meta),
    }))
    .filter(
      (
        entry,
      ): entry is {
        row: HaccpDeliveryLike;
        response: DispatchStructuredResponse;
      } => entry.response !== null,
    );

  if (structuredDispatchResponses.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      {structuredDispatchResponses.map(({ row, response }) => {
        const previewSections = response.sections.slice(0, 2);
        const hiddenSections = response.sections.slice(2);

        return (
          <section
            key={row.id}
            className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-white print:text-slate-950">
                  {departmentNameById[row.department_id] ?? "Reparto"}
                </div>
                <div className="mt-1 text-xs text-white/50 print:text-slate-500">
                  {staffNameById[row.staff_id ?? ""] ?? "Incaricato"} • inviato{" "}
                  {row.submitted_at
                    ? new Date(row.submitted_at).toLocaleString("it-IT")
                    : "ora non disponibile"}
                </div>
              </div>

              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("emerald")}`}
              >
                Compilato
              </span>
            </div>

            {response.summary ? (
              <div className="mt-3 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-3 text-sm text-emerald-100 print:border-slate-300 print:bg-slate-50 print:text-slate-800">
                {response.summary}
              </div>
            ) : null}

            {previewSections.length > 0 ? (
              <div className="mt-4 grid grid-cols-1 gap-3">
                {previewSections.map((section) => (
                  <div
                    key={`${row.id}:${section.title}`}
                    className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 print:border-slate-200 print:bg-white"
                  >
                    <div className="text-xs font-semibold uppercase tracking-wide text-white/45 print:text-slate-500">
                      {section.title}
                    </div>
                    <ul className="mt-2 space-y-1">
                      {section.values.slice(0, 3).map((value, index) => (
                        <li
                          key={`${row.id}:${section.title}:${index}`}
                          className="text-sm leading-6 text-white/80 print:text-slate-700"
                        >
                          • {value}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : null}

            {hiddenSections.length > 0 ? (
              <details className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-3 print:border-slate-200 print:bg-white">
                <summary className="cursor-pointer list-none text-sm font-medium text-white marker:hidden print:text-slate-900">
                  Vedi dettaglio completo reparto
                </summary>

                <div className="mt-3 grid grid-cols-1 gap-3">
                  {hiddenSections.map((section) => (
                    <div
                      key={`${row.id}:${section.title}`}
                      className="rounded-2xl border border-white/10 bg-black/20 p-3 print:border-slate-200 print:bg-white"
                    >
                      <div className="text-xs font-semibold uppercase tracking-wide text-white/45 print:text-slate-500">
                        {section.title}
                      </div>
                      <ul className="mt-2 space-y-1">
                        {section.values.map((value, index) => (
                          <li
                            key={`${row.id}:${section.title}:${index}`}
                            className="text-sm leading-6 text-white/80 print:text-slate-700"
                          >
                            • {value}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </details>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}