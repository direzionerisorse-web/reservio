"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";

type Department = {
  id: string;
  name: string;
};

type ReplyItem = {
  label?: string | null;
  qty?: string | null;
};

type ReplyMeta = {
  submitted_at?: string | null;
  sender_name?: string | null;
  notes?: string | null;
  items?: ReplyItem[] | null;
  summary?: string | null;
  source?: string | null;
};

type DeliveryRow = {
  id: string;
  department_id: string | null;
  staff_id: string | null;
  phone: string | null;
  status: string | null;
  sent_at: string | null;
  opened_at: string | null;
  dispatch_token_expires_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  meta: Record<string, unknown> | null;
  department_name: string | null;
  staff_name: string | null;
};

type PurchaseRow = {
  key: string;
  label: string;
  qtyDisplay: string;
  numericTotal: number | null;
  unit: string;
  rawQtys: string[];
  departments: string[];
  departmentCount: number;
  occurrences: number;
  lastDate: string | null;
};

type ArticleHistoryRow = {
  key: string;
  articleLabel: string;
  qtyDisplay: string;
  qtyRaw: string;
  departmentName: string;
  staffName: string | null;
  summary: string | null;
  notes: string | null;
  referenceDate: string | null;
  deliveryId: string;
};

function safeStr(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function fmtDateTime(dateISO?: string | null) {
  if (!dateISO) return "—";
  const d = new Date(dateISO);
  if (Number.isNaN(d.getTime())) return String(dateISO);
  return d.toLocaleString("it-IT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtDateOnly(dateISO?: string | null) {
  if (!dateISO) return "—";
  const d = new Date(dateISO);
  if (Number.isNaN(d.getTime())) return String(dateISO);
  return d.toLocaleDateString("it-IT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function statusLabel(status?: string | null) {
  const s = safeStr(status).toLowerCase();
  if (s === "submitted") return "Compilato";
  if (s === "opened") return "Aperto";
  if (s === "sent_manual") return "Inviato";
  if (s === "failed") return "Da verificare";
  return "Bozza";
}

function normalizeReply(meta: Record<string, unknown> | null | undefined): ReplyMeta | null {
  if (!meta || !isPlainObject(meta)) return null;
  const raw = meta.reply;
  if (!isPlainObject(raw)) return null;

  const itemsRaw = Array.isArray(raw.items) ? raw.items : [];
  const items: ReplyItem[] = itemsRaw
    .map((item) => {
      if (!isPlainObject(item)) return null;
      const label = safeStr(item.label);
      const qty = safeStr(item.qty);
      if (!label && !qty) return null;
      return {
        label: label || null,
        qty: qty || null,
      };
    })
    .filter(Boolean) as ReplyItem[];

  return {
    submitted_at: safeStr(raw.submitted_at) || null,
    sender_name: safeStr(raw.sender_name) || null,
    notes: safeStr(raw.notes) || null,
    items,
    summary: safeStr(raw.summary) || null,
    source: safeStr(raw.source) || null,
  };
}

function deliveryAudience(
  meta: Record<string, unknown> | null | undefined,
  fallbackDepartmentName?: string | null,
) {
  if (!meta || !isPlainObject(meta)) return fallbackDepartmentName || "Reparto";

  const direct =
    safeStr(meta.department_name) ||
    safeStr(meta.department) ||
    safeStr(meta.recipient_name) ||
    safeStr(meta.recipient_label);

  if (direct) return direct;

  const dispatch = isPlainObject(meta.dispatch) ? meta.dispatch : null;
  if (dispatch) {
    const nested =
      safeStr(dispatch.department_name) ||
      safeStr(dispatch.recipient_name) ||
      safeStr(dispatch.label) ||
      safeStr(dispatch.title);

    if (nested) return nested;
  }

  return fallbackDepartmentName || "Reparto";
}

function firstUsefulDate(row: DeliveryRow, reply: ReplyMeta | null): string | null {
  return (
    reply?.submitted_at ||
    row.opened_at ||
    row.sent_at ||
    row.created_at ||
    row.updated_at ||
    null
  );
}

function toLocalDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function startOfDayMs(dateValue: string) {
  if (!dateValue) return null;
  const d = new Date(`${dateValue}T00:00:00`);
  const ms = d.getTime();
  return Number.isNaN(ms) ? null : ms;
}

function endOfDayMs(dateValue: string) {
  if (!dateValue) return null;
  const d = new Date(`${dateValue}T23:59:59.999`);
  const ms = d.getTime();
  return Number.isNaN(ms) ? null : ms;
}

function cls(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function normalizeItemKey(label: string) {
  return label
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseQty(value: string): { amount: number | null; unit: string; raw: string } {
  const raw = safeStr(value);
  if (!raw) return { amount: null, unit: "", raw: "" };

  const normalized = raw.replace(",", ".");
  const match = normalized.match(/^(\d+(?:\.\d+)?)(?:\s*(.*))?$/);

  if (!match) {
    return { amount: null, unit: "", raw };
  }

  const amount = Number(match[1]);
  if (!Number.isFinite(amount)) {
    return { amount: null, unit: "", raw };
  }

  const unit = safeStr(match[2]).toLowerCase();
  return { amount, unit, raw };
}

function formatQtyTotal(amount: number, unit: string) {
  const rounded =
    Math.abs(amount - Math.round(amount)) < 0.000001
      ? String(Math.round(amount))
      : String(Number(amount.toFixed(2))).replace(".", ",");

  return unit ? `${rounded} ${unit}` : rounded;
}

export default function ReordersPrintPage() {
  const sp = useSearchParams();
  const { restaurantId } = useRestaurantStore();

  const departmentId = sp.get("department") || "all";
  const searchText = sp.get("q") || "";
  const articleQuery = sp.get("article") || "";
  const dateFrom = sp.get("from") || "";
  const dateTo = sp.get("to") || "";
  const rawMode = sp.get("mode");
  const mode =
    rawMode === "purchase" ? "purchase" : rawMode === "article" ? "article" : "history";
  const allowPurchasePrint = sp.get("print") === "1";
  const todayInputValue = useMemo(() => toLocalDateInputValue(new Date()), []);
  const effectiveDateFrom = mode === "purchase" ? todayInputValue : dateFrom;
  const effectiveDateTo = mode === "purchase" ? todayInputValue : dateTo;

  const [loading, setLoading] = useState(true);
  const [restaurantName, setRestaurantName] = useState("");
  const [departments, setDepartments] = useState<Department[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryRow[]>([]);

  const printCss = useMemo(() => {
    return `
@page { size: A4 portrait; margin: 10mm; }
html, body { background: #ffffff !important; }
* { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.noprint { display:none !important; }

:root{
  --ink: #0b1220;
  --muted: #475569;
  --line: #e5e7eb;
  --soft: #f8fafc;
  --accent-soft: #fff7ed;
  --accent-line: #fdba74;
  --accent-ink: #9a3412;
}

.wrap { font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial; color: var(--ink); }
.topbar { display:flex; align-items:flex-start; justify-content:space-between; gap: 10px; }
.h1 { font-size: 16px; font-weight: 900; letter-spacing: -0.02em; margin:0; }
.sub { margin-top: 3px; font-size: 11px; color: var(--muted); }
.kpis { display:flex; gap: 8px; flex-wrap:wrap; margin-top: 10px; }
.kpi { border: 1px solid var(--line); border-radius: 999px; padding: 6px 10px; font-size: 11px; background: #fff; }
.kpi strong { font-weight: 900; }

.filters { margin-top: 10px; border: 1px solid var(--line); border-radius: 12px; background:#fff; padding: 10px; }
.filtersGrid { display:grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.filterBox { border: 1px solid var(--line); border-radius: 10px; background: var(--soft); padding: 8px; }
.label { font-size: 10px; color: var(--muted); margin-bottom: 4px; }
.value { font-size: 11.5px; font-weight: 700; white-space: pre-wrap; }

.list { margin-top: 10px; display:flex; flex-direction:column; gap: 10px; }
.card { border: 1px solid var(--line); border-radius: 12px; overflow:hidden; background: #fff; break-inside: avoid; page-break-inside: avoid; }
.cardHead { padding: 8px 10px; background: var(--soft); border-bottom: 1px solid var(--line); display:flex; align-items:flex-start; justify-content:space-between; gap: 8px; }
.cardTitle { font-size: 12px; font-weight: 900; }
.badge { border: 1px solid var(--line); border-radius: 999px; padding: 4px 8px; font-size: 10px; background:#fff; white-space:nowrap; }
.cardBody { padding: 10px; }

.infoGrid { display:grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.infoBox { border: 1px solid var(--line); border-radius: 10px; background: #fff; padding: 8px; }
.bottomGrid { display:grid; grid-template-columns: 1.2fr 1fr; gap: 8px; margin-top: 8px; }

.items { margin-top: 8px; display:flex; flex-direction:column; gap: 6px; }
.itemRow { border: 1px solid var(--line); border-radius: 10px; padding: 7px 8px; display:flex; justify-content:space-between; gap: 8px; background: var(--soft); }
.itemName { font-size: 11px; font-weight: 700; }
.itemQty { font-size: 11px; color: var(--muted); white-space: nowrap; }

.purchaseTable { margin-top: 10px; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background:#fff; }
.purchaseHead, .purchaseRow {
  display:grid;
  grid-template-columns: minmax(0,1.35fr) minmax(120px,0.6fr) minmax(0,0.95fr) minmax(110px,0.55fr);
  gap: 0;
}
.purchaseHead {
  background: var(--soft);
  border-bottom: 1px solid var(--line);
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--muted);
}
.purchaseRow { border-top: 1px solid var(--line); }
.purchaseRow:first-of-type { border-top: none; }
.purchaseCell { padding: 9px 10px; font-size: 11px; }
.purchaseCellStrong { font-weight: 800; }
.purchaseMuted { color: var(--muted); }
.purchaseBadgeRow { display:flex; flex-wrap:wrap; gap: 6px; margin-top: 6px; }
.purchaseBadge {
  display:inline-flex;
  align-items:center;
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 3px 8px;
  font-size: 9.5px;
  font-weight: 800;
  background: #fff;
  white-space: nowrap;
}
.purchaseBadgeWarn {
  border-color: var(--accent-line);
  background: var(--accent-soft);
  color: var(--accent-ink);
}
.purchaseSection {
  margin-top: 12px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background:#fff;
  overflow:hidden;
  break-inside: avoid;
  page-break-inside: avoid;
}
.purchaseSectionHead {
  padding: 9px 10px;
  background: var(--soft);
  border-bottom: 1px solid var(--line);
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:10px;
}
.purchaseSectionTitle { font-size: 12px; font-weight: 900; }
.noteBox {
  margin-top: 8px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  padding: 8px;
}
.noteList { margin-top: 6px; display:flex; flex-direction:column; gap: 6px; }
.noteItem {
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--soft);
  padding: 7px 8px;
}
.noteMeta { font-size: 10px; color: var(--muted); margin-bottom: 3px; }
.noteText { font-size: 11px; white-space: pre-wrap; }

.articleTable { margin-top: 10px; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background:#fff; }
.articleHead, .articleRow {
  display:grid;
  grid-template-columns: minmax(0,1.15fr) minmax(110px,0.55fr) minmax(0,0.8fr) minmax(0,0.7fr) minmax(110px,0.55fr);
  gap: 0;
}
.articleHead {
  background: var(--soft);
  border-bottom: 1px solid var(--line);
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--muted);
}
.articleRow { border-top: 1px solid var(--line); }
.articleRow:first-of-type { border-top: none; }
.articleCell { padding: 9px 10px; font-size: 11px; }
.articleCellStrong { font-weight: 800; }
.articleMeta { color: var(--muted); font-size: 10px; margin-top: 4px; white-space: pre-wrap; }

.empty { border: 1px dashed var(--line); border-radius: 12px; padding: 14px; color: var(--muted); background:#fff; }
.footer { margin-top: 10px; font-size: 9.5px; color: var(--muted); display:flex; justify-content:space-between; gap: 10px; }
.small { font-size: 9.5px; color: var(--muted); }

@media print{
  .shrink { transform: scale(var(--print-scale, 0.97)); transform-origin: top left; width: 100%; }
}
`;
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      setLoading(true);

      if (!restaurantId) {
        setLoading(false);
        return;
      }

      const [restaurantRes, departmentRes, deliveryRes] = await Promise.all([
        supabase
          .from("restaurants")
          .select("id,name")
          .eq("id", restaurantId)
          .maybeSingle(),
        supabase
          .from("ops_departments")
          .select("id,name")
          .eq("restaurant_id", restaurantId)
          .order("name", { ascending: true }),
        supabase
          .from("ops_reorder_deliveries")
          .select(
            "id,department_id,staff_id,phone,status,sent_at,opened_at,dispatch_token_expires_at,created_at,updated_at,meta,staff_people(full_name),ops_departments(name)",
          )
          .eq("restaurant_id", restaurantId)
          .order("created_at", { ascending: false }),
      ]);

      if (cancelled) return;

      setRestaurantName(safeStr(restaurantRes.data?.name));

      const nextDepartments: Department[] = Array.isArray(departmentRes.data)
        ? departmentRes.data
            .filter(
              (row): row is Department =>
                !!row &&
                typeof row.id === "string" &&
                typeof row.name === "string",
            )
            .map((row) => ({
              id: row.id,
              name: row.name,
            }))
        : [];

      setDepartments(nextDepartments);

      const nextDeliveries: DeliveryRow[] = Array.isArray(deliveryRes.data)
        ? deliveryRes.data
            .map((row) => {
              const meta = isPlainObject(row?.meta) ? row.meta : {};
              const dispatchMeta = isPlainObject(meta.dispatch) ? meta.dispatch : null;

              const staffRelation = Array.isArray(row?.staff_people)
                ? row.staff_people[0]
                : row?.staff_people;
              const departmentRelation = Array.isArray(row?.ops_departments)
                ? row.ops_departments[0]
                : row?.ops_departments;

              return {
                id: safeStr(row?.id),
                department_id: safeStr(row?.department_id) || null,
                staff_id: safeStr(row?.staff_id) || null,
                phone: safeStr(row?.phone) || null,
                status: safeStr(row?.status) || null,
                sent_at: safeStr(row?.sent_at) || null,
                opened_at: safeStr(row?.opened_at) || null,
                dispatch_token_expires_at:
                  safeStr(row?.dispatch_token_expires_at) || null,
                created_at: safeStr(row?.created_at) || null,
                updated_at: safeStr(row?.updated_at) || null,
                meta,
                department_name:
                  safeStr(departmentRelation?.name) ||
                  safeStr(dispatchMeta?.department_name) ||
                  null,
                staff_name:
                  safeStr(staffRelation?.full_name) ||
                  safeStr(dispatchMeta?.recipient_name) ||
                  null,
              };
            })
            .filter((row) => !!row.id)
        : [];

      setDeliveries(nextDeliveries);
      setLoading(false);
    }

    void run();

    return () => {
      cancelled = true;
    };
  }, [restaurantId]);

  useEffect(() => {
    if (!restaurantId || mode !== "purchase" || allowPurchasePrint) return;

    let cancelled = false;

    async function redirectToChecklist() {
      const { data } = await (supabase as any)
        .from("ops_reorder_purchase_sheets")
        .select("public_token")
        .eq("restaurant_id", String(restaurantId))
        .eq("service_date", todayInputValue)
        .eq("status", "active")
        .gt("public_token_expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (cancelled) return;

      const token = safeStr(data?.public_token);
      if (token) {
        window.location.replace(`/ra/${encodeURIComponent(token)}`);
        return;
      }

      window.location.replace("/admin/reorders#purchase-sheet");
    }

    void redirectToChecklist();

    return () => {
      cancelled = true;
    };
  }, [allowPurchasePrint, mode, restaurantId, todayInputValue]);

  const filteredDeliveries = useMemo(() => {
    const search = safeStr(searchText).toLowerCase();
    const fromMs = startOfDayMs(effectiveDateFrom);
    const toMs = endOfDayMs(effectiveDateTo);

    return deliveries.filter((row) => {
      if (departmentId !== "all" && row.department_id !== departmentId) {
        return false;
      }

      const reply = normalizeReply(row.meta);
      const audience = deliveryAudience(row.meta, row.department_name);
      const referenceDate =
        mode === "purchase" ? reply?.submitted_at || row.updated_at || null : firstUsefulDate(row, reply);
      const referenceMs = referenceDate ? new Date(referenceDate).getTime() : NaN;

      if (fromMs !== null) {
        if (!Number.isFinite(referenceMs) || referenceMs < fromMs) return false;
      }

      if (toMs !== null) {
        if (!Number.isFinite(referenceMs) || referenceMs > toMs) return false;
      }

      if (!search) return true;

      const haystack = [
        row.id,
        row.department_name,
        row.staff_name,
        row.phone,
        row.status,
        audience,
        reply?.sender_name,
        reply?.summary,
        reply?.notes,
        ...(Array.isArray(reply?.items)
          ? reply.items.flatMap((item) => [item.label, item.qty])
          : []),
      ]
        .map((value) => safeStr(value).toLowerCase())
        .filter(Boolean)
        .join(" ");

      return haystack.includes(search);
    });
  }, [deliveries, departmentId, searchText, effectiveDateFrom, effectiveDateTo, mode]);

  const stats = useMemo(() => {
    return filteredDeliveries.reduce(
      (acc, row) => {
        acc.total += 1;

        const status = safeStr(row.status).toLowerCase();
        if (status === "submitted") acc.submitted += 1;
        if (status === "opened") acc.opened += 1;
        if (status === "sent_manual") acc.sent += 1;
        if (status === "failed") acc.failed += 1;

        return acc;
      },
      { total: 0, submitted: 0, opened: 0, sent: 0, failed: 0 },
    );
  }, [filteredDeliveries]);

  const activeDepartmentName = useMemo(() => {
    if (departmentId === "all") return "Tutti i reparti";
    const found = departments.find((dept) => dept.id === departmentId);
    return found?.name || "Reparto selezionato";
  }, [departments, departmentId]);

  const purchaseRows = useMemo(() => {
    const map = new Map<
      string,
      {
        label: string;
        numericTotal: number | null;
        unit: string;
        rawQtys: string[];
        departments: Set<string>;
        occurrences: number;
        lastDate: string | null;
      }
    >();

    filteredDeliveries.forEach((row) => {
      const reply = normalizeReply(row.meta);
      const audience = deliveryAudience(row.meta, row.department_name);
      const referenceDate = firstUsefulDate(row, reply);

      (reply?.items || []).forEach((item) => {
        const label = safeStr(item.label);
        if (!label) return;

        const key = normalizeItemKey(label);
        if (!key) return;

        const qtyRaw = safeStr(item.qty);
        const parsedQty = parseQty(qtyRaw);

        if (!map.has(key)) {
          map.set(key, {
            label,
            numericTotal: parsedQty.amount,
            unit: parsedQty.amount !== null ? parsedQty.unit : "",
            rawQtys: qtyRaw ? [qtyRaw] : [],
            departments: new Set(audience ? [audience] : []),
            occurrences: 1,
            lastDate: referenceDate,
          });
          return;
        }

        const current = map.get(key)!;
        current.occurrences += 1;
        if (audience) current.departments.add(audience);

        if (!current.lastDate) {
          current.lastDate = referenceDate;
        } else if (referenceDate) {
          const currentMs = new Date(current.lastDate).getTime();
          const nextMs = new Date(referenceDate).getTime();
          if (Number.isFinite(nextMs) && (!Number.isFinite(currentMs) || nextMs > currentMs)) {
            current.lastDate = referenceDate;
          }
        }

        if (qtyRaw) current.rawQtys.push(qtyRaw);

        const currentCanSum = current.numericTotal !== null;
        const nextCanSum = parsedQty.amount !== null;

        if (currentCanSum && nextCanSum) {
          const currentUnit = safeStr(current.unit).toLowerCase();
          const nextUnit = safeStr(parsedQty.unit).toLowerCase();
          if (currentUnit === nextUnit) {
            current.numericTotal = (current.numericTotal || 0) + (parsedQty.amount || 0);
            current.unit = currentUnit;
          } else {
            current.numericTotal = null;
            current.unit = "";
          }
        } else {
          current.numericTotal = null;
          current.unit = "";
        }
      });
    });

    return Array.from(map.entries())
      .map(([key, value]): PurchaseRow => {
        const qtyDisplay =
          value.numericTotal !== null
            ? formatQtyTotal(value.numericTotal, value.unit)
            : Array.from(new Set(value.rawQtys.filter(Boolean))).join(" + ") || "—";

        return {
          key,
          label: value.label,
          qtyDisplay,
          numericTotal: value.numericTotal,
          unit: value.unit,
          rawQtys: Array.from(new Set(value.rawQtys.filter(Boolean))),
          departments: Array.from(value.departments).sort((a, b) => a.localeCompare(b, "it-IT")),
          departmentCount: value.departments.size,
          occurrences: value.occurrences,
          lastDate: value.lastDate,
        };
      })
      .sort((a, b) => {
        if (b.departmentCount !== a.departmentCount) {
          return b.departmentCount - a.departmentCount;
        }
        return a.label.localeCompare(b.label, "it-IT");
      });
  }, [filteredDeliveries]);

  const multiDepartmentRowsCount = useMemo(() => {
    return purchaseRows.filter((row) => row.departmentCount > 1).length;
  }, [purchaseRows]);

  const articleRows = useMemo(() => {
    const articleSearch = normalizeItemKey(articleQuery);

    const rows: ArticleHistoryRow[] = [];

    filteredDeliveries.forEach((row) => {
      const reply = normalizeReply(row.meta);
      const audience = deliveryAudience(row.meta, row.department_name);
      const referenceDate = firstUsefulDate(row, reply);

      (reply?.items || []).forEach((item, index) => {
        const label = safeStr(item.label);
        if (!label) return;

        const normalizedLabel = normalizeItemKey(label);
        if (!normalizedLabel) return;

        if (articleSearch && !normalizedLabel.includes(articleSearch)) {
          return;
        }

        const qtyRaw = safeStr(item.qty);
        rows.push({
          key: `${row.id}-${index}-${normalizedLabel}-${qtyRaw}`,
          articleLabel: label,
          qtyDisplay: qtyRaw || "—",
          qtyRaw,
          departmentName: audience || "Reparto",
          staffName: row.staff_name || reply?.sender_name || null,
          summary: reply?.summary || null,
          notes: reply?.notes || null,
          referenceDate,
          deliveryId: row.id,
        });
      });
    });

    return rows.sort((a, b) => {
      const aMs = a.referenceDate ? new Date(a.referenceDate).getTime() : 0;
      const bMs = b.referenceDate ? new Date(b.referenceDate).getTime() : 0;
      if (bMs !== aMs) return bMs - aMs;
      return a.articleLabel.localeCompare(b.articleLabel, "it-IT");
    });
  }, [filteredDeliveries, articleQuery]);

  const distinctArticleCount = useMemo(() => {
    return new Set(articleRows.map((row) => normalizeItemKey(row.articleLabel))).size;
  }, [articleRows]);

  const departmentNotes = useMemo(() => {
    const map = new Map<
      string,
      {
        notes: Array<{ text: string; date: string | null }>;
      }
    >();

    filteredDeliveries.forEach((row) => {
      const reply = normalizeReply(row.meta);
      const audience = deliveryAudience(row.meta, row.department_name);
      const key = audience || "Reparto";
      const noteText = safeStr(reply?.notes);
      if (!noteText) return;

      if (!map.has(key)) {
        map.set(key, { notes: [] });
      }

      map.get(key)!.notes.push({
        text: noteText,
        date: firstUsefulDate(row, reply),
      });
    });

    return Array.from(map.entries())
      .map(([department, value]) => ({
        department,
        notes: value.notes
          .sort((a, b) => {
            const aMs = a.date ? new Date(a.date).getTime() : 0;
            const bMs = b.date ? new Date(b.date).getTime() : 0;
            return bMs - aMs;
          })
          .slice(0, 2),
      }))
      .sort((a, b) => a.department.localeCompare(b.department, "it-IT"));
  }, [filteredDeliveries]);

  const backParams = useMemo(() => {
    const params = new URLSearchParams();
    if (departmentId !== "all") params.set("department", departmentId);
    if (safeStr(searchText)) params.set("q", safeStr(searchText));
    if (safeStr(articleQuery)) params.set("article", safeStr(articleQuery));
    if (dateFrom) params.set("from", dateFrom);
    if (dateTo) params.set("to", dateTo);
    return params.toString();
  }, [departmentId, searchText, articleQuery, dateFrom, dateTo]);

  const historyHref = useMemo(() => {
    const params = new URLSearchParams();
    if (departmentId !== "all") params.set("department", departmentId);
    if (safeStr(searchText)) params.set("q", safeStr(searchText));
    if (dateFrom) params.set("from", dateFrom);
    if (dateTo) params.set("to", dateTo);
    return `/admin/reorders/print${params.toString() ? `?${params.toString()}` : ""}`;
  }, [departmentId, searchText, dateFrom, dateTo]);

  const purchaseHref = useMemo(() => {
    const params = new URLSearchParams();
    params.set("mode", "purchase");
    params.set("print", "1");
    if (departmentId !== "all") params.set("department", departmentId);
    if (safeStr(searchText)) params.set("q", safeStr(searchText));
    params.set("from", effectiveDateFrom);
    params.set("to", effectiveDateTo);
    return `/admin/reorders/print?${params.toString()}`;
  }, [departmentId, searchText, effectiveDateFrom, effectiveDateTo]);

  const articleHref = useMemo(() => {
    const params = new URLSearchParams();
    params.set("mode", "article");
    if (departmentId !== "all") params.set("department", departmentId);
    if (safeStr(searchText)) params.set("q", safeStr(searchText));
    if (safeStr(articleQuery)) params.set("article", safeStr(articleQuery));
    if (dateFrom) params.set("from", dateFrom);
    if (dateTo) params.set("to", dateTo);
    return `/admin/reorders/print?${params.toString()}`;
  }, [departmentId, searchText, articleQuery, dateFrom, dateTo]);

  if (!restaurantId) {
    return (
      <div className="p-4">
        <div className="text-sm text-red-700">Ristorante non selezionato.</div>
        <Link className="text-blue-600 underline" href="/admin/reorders">
          Torna a Riordini
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white text-slate-900 min-h-screen">
      <style dangerouslySetInnerHTML={{ __html: printCss }} />

      <div className="noprint border-b bg-white/95 backdrop-blur sticky top-0">
        <div className="mx-auto max-w-5xl px-4 py-3 flex items-center gap-2">
          <Link
            className="rounded-lg border px-3 py-1.5 text-sm hover:bg-slate-50"
            href={`/admin/reorders${backParams ? `?${backParams}` : ""}`}
          >
            ← Indietro
          </Link>
          <Link
            className={`rounded-lg border px-3 py-1.5 text-sm ${
              mode === "history" ? "bg-slate-100 font-semibold" : "hover:bg-slate-50"
            }`}
            href={historyHref}
          >
            Storico
          </Link>
          <Link
            className={`rounded-lg border px-3 py-1.5 text-sm ${
              mode === "purchase" ? "bg-slate-100 font-semibold" : "hover:bg-slate-50"
            }`}
            href={purchaseHref}
          >
            Foglio acquisti
          </Link>
          <Link
            className={`rounded-lg border px-3 py-1.5 text-sm ${
              mode === "article" ? "bg-slate-100 font-semibold" : "hover:bg-slate-50"
            }`}
            href={articleHref}
          >
            Storico articolo
          </Link>
          <button
            className="rounded-lg border px-3 py-1.5 text-sm hover:bg-slate-50"
            onClick={() => window.print()}
            type="button"
          >
            Stampa
          </button>
          <div className="ml-auto text-xs text-slate-500">
            A4 ·{" "}
            {mode === "purchase"
              ? "Foglio acquisti di oggi"
              : mode === "article"
                ? "Storico per articolo"
                : "Storico riordini"}
          </div>
        </div>
      </div>

      <div
        className={cls("wrap shrink mx-auto max-w-5xl px-4 py-5")}
        style={{ ["--print-scale" as any]: 0.97 }}
      >
        {loading ? (
          <div className="text-sm text-slate-600">Caricamento…</div>
        ) : (
          <>
            <div className="topbar">
              <div>
                <h1 className="h1">
                  {mode === "purchase"
                    ? "Foglio acquisti di oggi"
                    : mode === "article"
                      ? "Storico per articolo"
                      : "Storico riordini reparti"}
                </h1>
                <div className="sub">
                  {restaurantName || "Ristorante"} · Generato il{" "}
                  {new Date().toLocaleString("it-IT")}
                </div>
              </div>

              <div className="kpis">
                {mode === "purchase" ? (
                  <>
                    <div className="kpi">
                      <strong>Articoli</strong> {purchaseRows.length}
                    </div>
                    <div className="kpi">
                      <strong>Multi reparto</strong> {multiDepartmentRowsCount}
                    </div>
                    <div className="kpi">
                      <strong>Reparti</strong>{" "}
                      {new Set(purchaseRows.flatMap((row) => row.departments)).size}
                    </div>
                    <div className="kpi">
                      <strong>Richieste</strong> {filteredDeliveries.length}
                    </div>
                    <div className="kpi">
                      <strong>Note reparti</strong> {departmentNotes.length}
                    </div>
                  </>
                ) : mode === "article" ? (
                  <>
                    <div className="kpi">
                      <strong>Righe</strong> {articleRows.length}
                    </div>
                    <div className="kpi">
                      <strong>Articoli distinti</strong> {distinctArticleCount}
                    </div>
                    <div className="kpi">
                      <strong>Reparti</strong>{" "}
                      {new Set(articleRows.map((row) => row.departmentName)).size}
                    </div>
                    <div className="kpi">
                      <strong>Filtro articolo</strong>{" "}
                      {safeStr(articleQuery) || "Tutti"}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="kpi">
                      <strong>Totali</strong> {stats.total}
                    </div>
                    <div className="kpi">
                      <strong>Compilati</strong> {stats.submitted}
                    </div>
                    <div className="kpi">
                      <strong>Aperti</strong> {stats.opened}
                    </div>
                    <div className="kpi">
                      <strong>Inviati</strong> {stats.sent}
                    </div>
                    <div className="kpi">
                      <strong>Da verificare</strong> {stats.failed}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="filters">
              <div className="cardTitle">Filtri stampa</div>
              <div className="filtersGrid" style={{ marginTop: 8 }}>
                <div className="filterBox">
                  <div className="label">Reparto</div>
                  <div className="value">{activeDepartmentName}</div>
                </div>
                <div className="filterBox">
                  <div className="label">Ricerca</div>
                  <div className="value">{safeStr(searchText) || "Tutto"}</div>
                </div>
                <div className="filterBox">
                  <div className="label">Articolo</div>
                  <div className="value">{safeStr(articleQuery) || "Tutti gli articoli"}</div>
                </div>
                <div className="filterBox">
                  <div className="label">Periodo</div>
                  <div className="value">
                    {mode === "purchase" ? fmtDateOnly(effectiveDateFrom) : dateFrom ? fmtDateOnly(dateFrom) : "Inizio libero"}{"\n"}
                    {mode === "purchase" ? fmtDateOnly(effectiveDateTo) : dateTo ? fmtDateOnly(dateTo) : "Fine libera"}
                  </div>
                </div>
              </div>
            </div>

            {mode === "purchase" ? (
              purchaseRows.length === 0 ? (
                <div className="empty" style={{ marginTop: 10 }}>
                  Nessun articolo da acquistare con i filtri selezionati.
                </div>
              ) : (
                <>
                  <div className="purchaseTable">
                    <div className="purchaseHead">
                      <div className="purchaseCell">Articolo</div>
                      <div className="purchaseCell">Quantità totale</div>
                      <div className="purchaseCell">Reparti</div>
                      <div className="purchaseCell">Ultima richiesta</div>
                    </div>

                    {purchaseRows.map((row) => (
                      <div key={row.key} className="purchaseRow">
                        <div className="purchaseCell">
                          <div className="purchaseCellStrong">{row.label}</div>
                          <div className="purchaseMuted">
                            {row.occurrences > 1
                              ? `${row.occurrences} richieste raggruppate`
                              : "1 richiesta"}
                          </div>
                          {row.departmentCount > 1 ? (
                            <div className="purchaseBadgeRow">
                              <div className="purchaseBadge purchaseBadgeWarn">
                                Multi reparto
                              </div>
                              <div className="purchaseBadge">
                                {row.departmentCount} reparti coinvolti
                              </div>
                            </div>
                          ) : null}
                        </div>
                        <div className="purchaseCell">
                          <div className="purchaseCellStrong">{row.qtyDisplay}</div>
                        </div>
                        <div className="purchaseCell">
                          <div>{row.departments.join(", ") || "—"}</div>
                          <div className="purchaseMuted" style={{ marginTop: 4 }}>
                            {row.departmentCount > 1
                              ? `Richiesto da ${row.departmentCount} reparti`
                              : "Richiesto da 1 reparto"}
                          </div>
                        </div>
                        <div className="purchaseCell">
                          <div>{fmtDateTime(row.lastDate)}</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {departmentNotes.length > 0 ? (
                    <div className="purchaseSection">
                      <div className="purchaseSectionHead">
                        <div className="purchaseSectionTitle">Note utili dei reparti</div>
                        <div className="small">Ultime note, senza duplicare tutto lo storico</div>
                      </div>

                      <div style={{ padding: 10 }}>
                        {departmentNotes.map((entry) => (
                          <div key={entry.department} className="noteBox">
                            <div className="purchaseSectionTitle" style={{ fontSize: 11.5 }}>
                              {entry.department}
                            </div>
                            <div className="noteList">
                              {entry.notes.map((note, index) => (
                                <div
                                  key={`${entry.department}-${index}-${note.text.slice(0, 24)}`}
                                  className="noteItem"
                                >
                                  <div className="noteMeta">
                                    {fmtDateTime(note.date)}
                                  </div>
                                  <div className="noteText">{note.text}</div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </>
              )
            ) : mode === "article" ? (
              articleRows.length === 0 ? (
                <div className="empty" style={{ marginTop: 10 }}>
                  Nessun articolo trovato con i filtri selezionati.
                </div>
              ) : (
                <div className="articleTable">
                  <div className="articleHead">
                    <div className="articleCell">Articolo</div>
                    <div className="articleCell">Quantità</div>
                    <div className="articleCell">Reparto</div>
                    <div className="articleCell">Persona</div>
                    <div className="articleCell">Data</div>
                  </div>

                  {articleRows.map((row) => (
                    <div key={row.key} className="articleRow">
                      <div className="articleCell">
                        <div className="articleCellStrong">{row.articleLabel}</div>
                        {row.summary ? (
                          <div className="articleMeta">Riassunto: {row.summary}</div>
                        ) : row.notes ? (
                          <div className="articleMeta">Note: {row.notes}</div>
                        ) : null}
                      </div>
                      <div className="articleCell">
                        <div className="articleCellStrong">{row.qtyDisplay}</div>
                      </div>
                      <div className="articleCell">
                        <div>{row.departmentName}</div>
                      </div>
                      <div className="articleCell">
                        <div>{row.staffName || "—"}</div>
                      </div>
                      <div className="articleCell">
                        <div>{fmtDateTime(row.referenceDate)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : filteredDeliveries.length === 0 ? (
              <div className="empty" style={{ marginTop: 10 }}>
                Nessun riordino trovato con i filtri selezionati.
              </div>
            ) : (
              <div className="list">
                {filteredDeliveries.map((row) => {
                  const reply = normalizeReply(row.meta);
                  const audience = deliveryAudience(row.meta, row.department_name);
                  const referenceDate = firstUsefulDate(row, reply);

                  return (
                    <div key={row.id} className="card">
                      <div className="cardHead">
                        <div>
                          <div className="cardTitle">{audience}</div>
                          <div className="small">
                            Riferimento storico: {fmtDateTime(referenceDate)}
                          </div>
                        </div>
                        <div className="badge">{statusLabel(row.status)}</div>
                      </div>

                      <div className="cardBody">
                        <div className="infoGrid">
                          <div className="infoBox">
                            <div className="label">Persona</div>
                            <div className="value">{row.staff_name || reply?.sender_name || "—"}</div>
                          </div>
                          <div className="infoBox">
                            <div className="label">Contatto</div>
                            <div className="value">{row.phone || "—"}</div>
                          </div>
                          <div className="infoBox">
                            <div className="label">Inviato</div>
                            <div className="value">{fmtDateTime(row.sent_at)}</div>
                          </div>
                          <div className="infoBox">
                            <div className="label">Aperto</div>
                            <div className="value">{fmtDateTime(row.opened_at)}</div>
                          </div>
                        </div>

                        <div className="bottomGrid">
                          <div className="infoBox">
                            <div className="label">Riassunto veloce</div>
                            <div className="value">{reply?.summary || "—"}</div>

                            <div style={{ height: 8 }} />

                            <div className="label">Note reparto</div>
                            <div className="value">{reply?.notes || "—"}</div>
                          </div>

                          <div className="infoBox">
                            <div className="label">Articoli richiesti</div>

                            {Array.isArray(reply?.items) && reply.items.length > 0 ? (
                              <div className="items">
                                {reply.items.map((item, index) => (
                                  <div
                                    key={`${row.id}-${index}-${safeStr(item.label)}-${safeStr(item.qty)}`}
                                    className="itemRow"
                                  >
                                    <div className="itemName">{safeStr(item.label) || "Articolo"}</div>
                                    <div className="itemQty">{safeStr(item.qty) || "—"}</div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="value">Nessun articolo indicato.</div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="footer">
              <div>
                WePAX ·{" "}
                {mode === "purchase"
                  ? "Foglio acquisti di oggi"
                  : mode === "article"
                    ? "Storico per articolo"
                    : "Riordino reparti"}
              </div>
              <div>{new Date().toLocaleString("it-IT")}</div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
