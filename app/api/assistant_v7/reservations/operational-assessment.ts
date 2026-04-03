import type { ReservationDraft } from "../1_core";
import type { ReservationRowLite } from "./shared";

export type ReservationOperationalIssueType =
  | "strong_duplicate"
  | "probable_duplicate"
  | "suspicious_similarity"
  | "capacity_warning"
  | "incomplete_data_anomaly"
  | "consistency_anomaly";

export type ReservationOperationalCertainty = "high" | "medium" | "low";
export type ReservationOperationalSeverity = "high" | "medium" | "low";

export type ReservationOperationalRecommendedAction =
  | "review_keep_one"
  | "review_cancel_duplicate"
  | "verify_phone"
  | "verify_name"
  | "widen_search"
  | "monitor_slot"
  | "review_area_assignment";

export type ReservationOperationalAssessment = {
  issueType: ReservationOperationalIssueType;
  certainty: ReservationOperationalCertainty;
  severity: ReservationOperationalSeverity;
  recommendedAction: ReservationOperationalRecommendedAction;
  shortReason: string;
  operatorHint: string;
  reasonBits: string[];
};

function norm(v?: string | number | null) {
  return String(v ?? "").trim().toLowerCase();
}

function compact(values: Array<string | number | null | undefined>) {
  return Array.from(
    new Set(
      values
        .map((v) => String(v ?? "").trim())
        .filter(Boolean),
    ),
  );
}

function countMissingFields(rows: ReservationRowLite[]) {
  let missingPhone = 0;
  let missingArea = 0;
  let missingTime = 0;
  let missingName = 0;

  for (const row of rows) {
    if (!String(row.phone || "").trim()) missingPhone += 1;
    if (!String(row.area || "").trim()) missingArea += 1;
    if (!String(row.time || "").trim()) missingTime += 1;
    if (!String(row.name || "").trim()) missingName += 1;
  }

  return {
    missingPhone,
    missingArea,
    missingTime,
    missingName,
  };
}

function hasStrongPhoneMatch(rows: ReservationRowLite[]) {
  const phones = compact(rows.map((r) => r.phone));
  return phones.length === 1 && phones[0].length >= 5;
}

function hasStrongNameMatch(rows: ReservationRowLite[]) {
  const names = compact(rows.map((r) => r.name).map((v) => norm(v)));
  return names.length === 1 && names[0].length >= 2;
}

function hasSameDate(rows: ReservationRowLite[]) {
  return compact(rows.map((r) => r.date)).length === 1;
}

function hasSameTime(rows: ReservationRowLite[]) {
  return compact(rows.map((r) => r.time)).length === 1;
}

function hasSamePax(rows: ReservationRowLite[]) {
  return compact(rows.map((r) => r.pax)).length === 1;
}

function hasSameArea(rows: ReservationRowLite[]) {
  return compact(rows.map((r) => r.area)).length === 1;
}

function hasPhoneConflict(rows: ReservationRowLite[]) {
  const phones = compact(rows.map((r) => r.phone));
  return phones.length > 1;
}

function hasAreaConflict(rows: ReservationRowLite[]) {
  const areas = compact(rows.map((r) => r.area));
  return areas.length > 1;
}

function hasNameConflict(rows: ReservationRowLite[]) {
  const names = compact(rows.map((r) => r.name).map((v) => norm(v)));
  return names.length > 1;
}

function buildStrongDuplicateAssessment(
  rows: ReservationRowLite[],
): ReservationOperationalAssessment {
  const reasonBits: string[] = [];

  if (hasStrongPhoneMatch(rows)) reasonBits.push("stesso telefono");
  if (hasStrongNameMatch(rows)) reasonBits.push("stesso nome");
  if (hasSameDate(rows)) reasonBits.push("stessa data");
  if (hasSameTime(rows)) reasonBits.push("stessa fascia");
  if (hasSamePax(rows)) reasonBits.push("stessi pax");
  if (hasSameArea(rows)) reasonBits.push("stessa area");

  return {
    issueType: "strong_duplicate",
    certainty: "high",
    severity: "high",
    recommendedAction: "review_cancel_duplicate",
    shortReason: "I segnali sono molto forti e fanno pensare a un doppione quasi certo.",
    operatorHint:
      "Operativamente partirei dal tenere la prenotazione corretta e verificare l’annullo delle altre.",
    reasonBits,
  };
}

function buildConsistencyAssessment(
  rows: ReservationRowLite[],
): ReservationOperationalAssessment {
  const reasonBits: string[] = [];

  if (hasStrongPhoneMatch(rows) && hasNameConflict(rows)) {
    reasonBits.push("stesso telefono con nomi diversi");
  }
  if (hasStrongNameMatch(rows) && hasPhoneConflict(rows)) {
    reasonBits.push("stesso nome con telefoni diversi");
  }
  if (hasAreaConflict(rows)) {
    reasonBits.push("aree diverse");
  }
  if (!hasSameTime(rows)) {
    reasonBits.push("orari diversi");
  }

  return {
    issueType: "consistency_anomaly",
    certainty: "medium",
    severity: "medium",
    recommendedAction: hasAreaConflict(rows)
      ? "review_area_assignment"
      : hasPhoneConflict(rows)
        ? "verify_phone"
        : "verify_name",
    shortReason: "Vedo dati che non tornano del tutto e meritano verifica prima di trattarli come doppioni certi.",
    operatorHint:
      "Partirei dal controllo di telefono, nome e area per capire quale scheda è quella corretta.",
    reasonBits,
  };
}

function buildIncompleteDataAssessment(
  rows: ReservationRowLite[],
): ReservationOperationalAssessment {
  const missing = countMissingFields(rows);
  const reasonBits: string[] = [];

  if (missing.missingPhone > 0) reasonBits.push("telefono mancante");
  if (missing.missingArea > 0) reasonBits.push("area mancante");
  if (missing.missingTime > 0) reasonBits.push("orario mancante");
  if (missing.missingName > 0) reasonBits.push("nome debole o mancante");

  return {
    issueType: "incomplete_data_anomaly",
    certainty: "medium",
    severity: "medium",
    recommendedAction: missing.missingPhone > 0 ? "verify_phone" : "widen_search",
    shortReason: "Il controllo è limitato perché alcuni dati sono incompleti.",
    operatorHint:
      "Prima di decidere se è un doppione, conviene completare o verificare i dati mancanti.",
    reasonBits,
  };
}

function buildProbableDuplicateAssessment(
  rows: ReservationRowLite[],
): ReservationOperationalAssessment {
  const reasonBits: string[] = [];

  if (hasStrongNameMatch(rows)) reasonBits.push("stesso nome");
  if (hasSameDate(rows)) reasonBits.push("stessa data");
  if (hasSameTime(rows)) reasonBits.push("fascia molto vicina");
  if (hasSamePax(rows)) reasonBits.push("pax uguali");
  if (hasSameArea(rows)) reasonBits.push("area coerente");

  return {
    issueType: "probable_duplicate",
    certainty: "medium",
    severity: "medium",
    recommendedAction: "review_keep_one",
    shortReason: "I segnali sono buoni, ma non abbastanza puliti da trattarlo come doppione certo.",
    operatorHint:
      "Operativamente conviene verificare quale tenere e poi decidere se annullare le altre.",
    reasonBits,
  };
}

function buildSuspiciousSimilarityAssessment(
  rows: ReservationRowLite[],
): ReservationOperationalAssessment {
  const reasonBits: string[] = [];

  if (hasStrongNameMatch(rows)) reasonBits.push("nome simile");
  if (hasSameDate(rows)) reasonBits.push("stessa data");
  if (hasSameTime(rows)) reasonBits.push("stessa fascia");
  if (hasSameArea(rows)) reasonBits.push("stessa area");

  return {
    issueType: "suspicious_similarity",
    certainty: "low",
    severity: "low",
    recommendedAction: "widen_search",
    shortReason: "Vedo una somiglianza da controllare, ma non abbastanza per parlare di doppione vero.",
    operatorHint:
      "Meglio allargare il controllo oppure verificare prima telefono e nome.",
    reasonBits,
  };
}

export function buildOperationalDuplicateAssessment(args: {
  duplicates: ReservationRowLite[];
  draft?: ReservationDraft | null;
  anomalyMode?: boolean;
}): ReservationOperationalAssessment | null {
  const rows = Array.isArray(args.duplicates) ? args.duplicates.filter(Boolean) : [];
  if (!rows.length) return null;

  const missing = countMissingFields(rows);
  const strongPhone = hasStrongPhoneMatch(rows);
  const strongName = hasStrongNameMatch(rows);
  const sameDate = hasSameDate(rows);
  const sameTime = hasSameTime(rows);
  const samePax = hasSamePax(rows);
  const sameArea = hasSameArea(rows);

  const missingSignals =
    missing.missingPhone + missing.missingArea + missing.missingTime + missing.missingName;

  if (missingSignals >= 2) {
    return buildIncompleteDataAssessment(rows);
  }

  if (
    (strongPhone && hasNameConflict(rows)) ||
    (strongName && hasPhoneConflict(rows)) ||
    (sameDate && sameTime && hasAreaConflict(rows))
  ) {
    return buildConsistencyAssessment(rows);
  }

  if (strongPhone && strongName && sameDate && sameTime && samePax) {
    return buildStrongDuplicateAssessment(rows);
  }

  if ((strongName || strongPhone) && sameDate && sameTime) {
    return buildProbableDuplicateAssessment(rows);
  }

  if (args.anomalyMode && sameDate && sameTime && sameArea && rows.length >= 3) {
    return {
      issueType: "capacity_warning",
      certainty: "medium",
      severity: "medium",
      recommendedAction: "monitor_slot",
      shortReason: "Non vedo un doppione forte, ma la concentrazione sulla stessa fascia merita attenzione.",
      operatorHint:
        "Questa fascia la terrei monitorata prima di caricarla ancora.",
      reasonBits: ["fascia concentrata", "stessa area", "stesso orario"],
    };
  }

  if (sameDate && (sameTime || sameArea)) {
    return buildSuspiciousSimilarityAssessment(rows);
  }

  return buildSuspiciousSimilarityAssessment(rows);
}