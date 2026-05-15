"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Send,
  RefreshCw,
  Package2,
  Building2,
  Clock3,
  Phone,
  User,
  CheckCircle2,
  AlertTriangle,
  Search,
  CalendarRange,
  X,
  ChevronDown,
  ShoppingCart,
  FileText,
  SendHorizonal,
  Rows3,
  Sparkles,
  MessageCircle,
  BookOpen,
  Plus,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";

type Department = {
  id: string;
  name: string;
};

type StaffPerson = {
  id: string;
  department_id: string | null;
  full_name: string;
  phone: string | null;
};

type DraftLine = {
  id: string;
  label: string;
  qty: string;
};

type ReorderDraft = Record<string, DraftLine[]>;

type ReorderTab = "draft" | "suggested" | "history";

type ReorderCandidate = {
  id: string;
  department_key: string | null;
  department_label: string | null;
  item_label: string | null;
  item_source: string | null;
  confidence: string | null;
  reason: string | null;
  status: string | null;
  source_file_name: string | null;
  created_at: string | null;
};

type ReplyItem = {
  label?: string | null;
  qty?: string | null;
  category?: string | null;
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
  submitted_at: string | null;
  dispatch_token_expires_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  meta: Record<string, unknown> | null;
  department_name: string | null;
  staff_name: string | null;
};

type DispatchDraft = {
  departmentId: string;
  staffId: string;
  phone: string;
};

type DispatchResult = {
  url: string;
  departmentName: string;
  staffName: string;
  phone: string;
};

type PurchaseRow = {
  id: string;
  deliveryId: string;
  departmentId: string | null;
  departmentName: string;
  staffName: string | null;
  category: string;
  article: string;
  qty: string;
  submittedAt: string | null;
};

type DepartmentReturnRow = {
  id: string;
  departmentName: string;
  staffName: string | null;
  summary: string;
  itemCount: number;
  submittedAt: string | null;
};

type PurchaseRequest = {
  id: string;
  qty: string;
  departmentName: string;
  staffName: string | null;
};

type PurchaseItem = {
  id: string;
  category: string;
  article: string;
  qty: string;
  departments: string[];
  people: string[];
  requests: PurchaseRequest[];
};

type PurchaseSheetState = {
  id: string;
  publicUrl: string;
  checklist: Record<string, { checked?: boolean; note?: string }>;
  updatedAt: string | null;
};

const REORDER_CATEGORY_ORDER = [
  "Freschi e latticini",
  "Frutta e verdura",
  "Carni",
  "Pesce",
  "Secchi e dispensa",
  "Bar e bevande",
  "Materiale di consumo",
  "Aggiunti dal reparto",
] as const;

const REORDER_CATEGORY_STYLES: Record<
  string,
  { label: string; icon: string; dot: string; bg: string; border: string; text: string }
> = {
  "Freschi e latticini": {
    label: "Latticini",
    icon: "🧀",
    dot: "bg-amber-300",
    bg: "bg-amber-500/10",
    border: "border-amber-500/25",
    text: "text-amber-100",
  },
  "Frutta e verdura": {
    label: "Verdure & Ortofrutta",
    icon: "🥦",
    dot: "bg-lime-300",
    bg: "bg-lime-500/10",
    border: "border-lime-500/25",
    text: "text-lime-100",
  },
  Carni: {
    label: "Carne",
    icon: "🥩",
    dot: "bg-rose-300",
    bg: "bg-rose-500/10",
    border: "border-rose-500/25",
    text: "text-rose-100",
  },
  Pesce: {
    label: "Pesce",
    icon: "🐟",
    dot: "bg-sky-300",
    bg: "bg-sky-500/10",
    border: "border-sky-500/25",
    text: "text-sky-100",
  },
  "Secchi e dispensa": {
    label: "Secchi & Dispensa",
    icon: "🌾",
    dot: "bg-violet-300",
    bg: "bg-violet-500/10",
    border: "border-violet-500/25",
    text: "text-violet-100",
  },
  "Bar e bevande": {
    label: "Bevande & Alcolici",
    icon: "🍺",
    dot: "bg-cyan-300",
    bg: "bg-cyan-500/10",
    border: "border-cyan-500/25",
    text: "text-cyan-100",
  },
  "Materiale di consumo": {
    label: "Pulizia & Igiene",
    icon: "🧹",
    dot: "bg-emerald-300",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/25",
    text: "text-emerald-100",
  },
  "Aggiunti dal reparto": {
    label: "Altro",
    icon: "📦",
    dot: "bg-slate-300",
    bg: "bg-slate-500/10",
    border: "border-slate-500/25",
    text: "text-slate-100",
  },
};

function safeStr(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizePurchaseName(value: string) {
  return safeStr(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseQuantity(value: string) {
  const clean = safeStr(value).toLowerCase().replace(",", ".");
  const match = clean.match(/^(\d+(?:\.\d+)?)\s*([a-zà-ù%]+)?$/i);
  if (!match) return null;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount)) return null;
  return { amount, unit: safeStr(match[2]) };
}

function summarizeQuantities(values: string[]) {
  const cleanValues = values.map(safeStr).filter(Boolean);
  if (!cleanValues.length) return "—";

  const parsed = cleanValues.map(parseQuantity);
  const allParsed = parsed.every(Boolean);
  const firstUnit = parsed[0]?.unit ?? "";
  const sameUnit = parsed.every((item) => item?.unit === firstUnit);

  if (allParsed && sameUnit) {
    const total = parsed.reduce((sum, item) => sum + (item?.amount ?? 0), 0);
    const formatted = Number.isInteger(total)
      ? String(total)
      : total.toLocaleString("it-IT", { maximumFractionDigits: 2 });
    return firstUnit ? `${formatted} ${firstUnit}` : formatted;
  }

  return cleanValues.join(" + ");
}

function groupPurchaseRows(rows: PurchaseRow[]) {
  const itemMap = new Map<string, PurchaseItem>();

  rows.forEach((row) => {
    const category = safeStr(row.category) || "Senza categoria";
    const article = safeStr(row.article);
    if (!article) return;

    const key = `${category}|${normalizePurchaseName(article)}`;
    const request: PurchaseRequest = {
      id: row.id,
      qty: row.qty,
      departmentName: row.departmentName,
      staffName: row.staffName,
    };
    const previous = itemMap.get(key);

    if (!previous) {
      itemMap.set(key, {
        id: key,
        category,
        article,
        qty: summarizeQuantities([row.qty]),
        departments: [row.departmentName],
        people: row.staffName ? [row.staffName] : [],
        requests: [request],
      });
      return;
    }

    const requests = [...previous.requests, request];
    const departments = Array.from(
      new Set([...previous.departments, row.departmentName].filter(Boolean)),
    );
    const people = Array.from(
      new Set([...previous.people, row.staffName].filter(Boolean) as string[]),
    );
    itemMap.set(key, {
      ...previous,
      qty: summarizeQuantities(requests.map((item) => item.qty)),
      departments,
      people,
      requests,
    });
  });

  const groups = new Map<string, PurchaseItem[]>();
  Array.from(itemMap.values()).forEach((item) => {
    groups.set(item.category, [...(groups.get(item.category) || []), item]);
  });

  const ordered = REORDER_CATEGORY_ORDER.map((category) => ({
    category,
    rows: groups.get(category) || [],
  }));
  const known = new Set(REORDER_CATEGORY_ORDER);
  const extra = Array.from(groups.entries())
    .filter(([category]) => !known.has(category as (typeof REORDER_CATEGORY_ORDER)[number]))
    .map(([category, rows]) => ({ category, rows }));

  return [...ordered, ...extra];
}

function normalizePurchaseSheet(row: unknown): PurchaseSheetState | null {
  if (!isPlainObject(row)) return null;
  const id = safeStr(row.id);
  const token = safeStr(row.public_token);
  const meta = isPlainObject(row.meta) ? row.meta : {};
  const checklistRaw = isPlainObject(meta.checklist) ? meta.checklist : {};
  const checklist: PurchaseSheetState["checklist"] = {};

  Object.entries(checklistRaw).forEach(([key, value]) => {
    if (!isPlainObject(value)) return;
    checklist[key] = {
      checked: value.checked === true,
      note: safeStr(value.note),
    };
  });

  if (!id || !token) return null;

  return {
    id,
    publicUrl:
      typeof window !== "undefined"
        ? `${window.location.origin}/ra/${encodeURIComponent(token)}`
        : `/ra/${encodeURIComponent(token)}`,
    checklist,
    updatedAt: safeStr(row.updated_at) || null,
  };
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
  return "Da preparare";
}

function statusClasses(status?: string | null) {
  const s = safeStr(status).toLowerCase();

  if (s === "submitted") {
    return "border-emerald-500/20 bg-emerald-500/10 text-emerald-200";
  }
  if (s === "opened") {
    return "border-cyan-500/20 bg-cyan-500/10 text-cyan-200";
  }
  if (s === "sent_manual") {
    return "border-sky-500/20 bg-sky-500/10 text-sky-200";
  }
  if (s === "failed") {
    return "border-rose-500/20 bg-rose-500/10 text-rose-200";
  }

  return "border-white/10 bg-white/5 text-slate-200";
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
        category: safeStr(item.category) || null,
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

function telegramShareUrl(message: string) {
  const text = encodeURIComponent(message);
  return `https://t.me/share/url?text=${text}`;
}

function cleanReorderLabel(value: unknown) {
  return safeStr(value)
    .replace(/\([^)]*\d{1,4}(?:[,.]\d{1,2})?\s*€[^)]*\)/g, "")
    .replace(/€\s*\d{1,4}(?:[,.]\d{1,2})?/g, "")
    .replace(/\b\d{1,4}(?:[,.]\d{1,2})?\s*€\b/g, "")
    .replace(/\b\d{1,4}(?:[,.]\d{1,2})\b/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function draftLineId() {
  return `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function candidateStatusLabel(status?: string | null) {
  if (safeStr(status) === "confirmed") return "Confermato";
  return "Da controllare";
}

function candidateStatusClass(status?: string | null) {
  if (safeStr(status) === "confirmed") {
    return "border-emerald-500/25 bg-emerald-500/10 text-emerald-100";
  }

  return "border-amber-500/25 bg-amber-500/10 text-amber-100";
}

const NOT_REORDER_ITEM_HINTS = [
  "alla",
  "allo",
  "alle",
  "agli",
  "dello chef",
  "marinato",
  "marinata",
  "saltato",
  "saltata",
  "vellutina",
  "frittura",
  "fritto",
  "tagliata",
  "tagliere",
  "insalata di",
  "crostini",
  "petali",
  "selezione",
  "coni",
  "persone",
  "schiacciata",
  "trofie",
  "linguine",
  "spaghetti",
  "fregola",
  "risotto",
  "cheesecake",
  "panna cotta",
  "tiramisu",
  "tiramisù",
];

function looksLikeUsableCandidate(candidate: ReorderCandidate) {
  const label = safeStr(candidate.item_label).toLowerCase();
  const department = safeStr(candidate.department_key).toLowerCase();
  if (!label) return false;
  if (NOT_REORDER_ITEM_HINTS.some((hint) => label.includes(hint))) return false;
  if ((department === "kitchen" || department === "pizzeria") && label.split(/\s+/).length > 4) {
    return false;
  }
  return true;
}

export default function ReordersPage() {
  const { restaurantId } = useRestaurantStore();

  const [departments, setDepartments] = useState<Department[]>([]);
  const [staffPeople, setStaffPeople] = useState<StaffPerson[]>([]);
  const [draft, setDraft] = useState<ReorderDraft>({});
  const [deliveries, setDeliveries] = useState<DeliveryRow[]>([]);
  const [reorderCandidates, setReorderCandidates] = useState<ReorderCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [readError, setReadError] = useState("");
  const [dispatchSending, setDispatchSending] = useState(false);
  const [dispatchError, setDispatchError] = useState("");
  const [dispatchResult, setDispatchResult] = useState<DispatchResult | null>(null);
  const [purchaseSheet, setPurchaseSheet] = useState<PurchaseSheetState | null>(null);
  const [purchaseSheetSending, setPurchaseSheetSending] = useState(false);
  const [purchaseSheetError, setPurchaseSheetError] = useState("");
  const [dispatchDraft, setDispatchDraft] = useState<DispatchDraft>({
    departmentId: "",
    staffId: "",
    phone: "",
  });
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("all");
  const [searchText, setSearchText] = useState("");
  const [articleText, setArticleText] = useState("");
  const [candidateQty, setCandidateQty] = useState<Record<string, string>>({});
  const [candidateTarget, setCandidateTarget] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState<ReorderTab | null>(null);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [purchaseSearch, setPurchaseSearch] = useState("");
  const [purchaseDepartmentFilter, setPurchaseDepartmentFilter] = useState("all");
  const [purchaseCategoryFilter, setPurchaseCategoryFilter] = useState("all");
  const [purchaseChecked, setPurchaseChecked] = useState<Record<string, boolean>>({});
  const [purchaseNotes, setPurchaseNotes] = useState<Record<string, string>>({});
  const [purchaseOpenCategories, setPurchaseOpenCategories] = useState<Record<string, boolean>>(
    () =>
      Object.fromEntries(
        REORDER_CATEGORY_ORDER.map((category) => [category, true]),
      ) as Record<string, boolean>,
  );

  const openAssistant = useCallback((prefill: string) => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent("wepax:assistant:open", {
        detail: { prefill },
      }),
    );
  }, []);

  const askAssistant = useCallback((question: string) => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent("wepax:assistant:ask", {
        detail: { prompt: question },
      }),
    );
  }, []);

  const openDocs = useCallback((question: string) => {
    if (typeof window === "undefined") return;
    const href = `/admin/docs?q=${encodeURIComponent(question)}`;
    window.location.href = href;
  }, []);

  const refreshPurchaseSheet = useCallback(async () => {
    if (!restaurantId) return;

    const today = toLocalDateInputValue(new Date());
    const { data: sheetData } = await (supabase as any)
      .from("ops_reorder_purchase_sheets")
      .select("id,public_token,meta,updated_at")
      .eq("restaurant_id", restaurantId)
      .eq("service_date", today)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    setPurchaseSheet(normalizePurchaseSheet(sheetData));
  }, [restaurantId]);

  useEffect(() => {
    if (!restaurantId) {
      setDepartments([]);
      setStaffPeople([]);
      setDeliveries([]);
      setReorderCandidates([]);
      setPurchaseSheet(null);
      setLoading(false);
      return;
    }

    const currentRestaurantId = restaurantId;

    async function loadAll() {
      setLoading(true);
      setReadError("");

      const { data: departmentData } = await supabase
        .from("ops_departments")
        .select("id,name")
        .eq("restaurant_id", currentRestaurantId)
        .order("name");

      const nextDepartments = Array.isArray(departmentData)
        ? departmentData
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

      const { data: staffData } = await supabase
        .from("staff_people")
        .select("id,department_id,full_name,phone")
        .eq("restaurant_id", currentRestaurantId)
        .order("full_name", { ascending: true });

      const nextStaffPeople = Array.isArray(staffData)
        ? staffData
            .filter(
              (row): row is {
                id: string;
                department_id: string | null;
                full_name: string;
                phone: string | null;
              } =>
                !!row &&
                typeof row.id === "string" &&
                typeof row.full_name === "string",
            )
            .map((row) => ({
              id: row.id,
              department_id: safeStr(row.department_id) || null,
              full_name: row.full_name,
              phone: safeStr(row.phone) || null,
            }))
        : [];

      setStaffPeople(nextStaffPeople);

      const { data: deliveryData, error: deliveryError } = await supabase
        .from("ops_reorder_deliveries")
        .select(
          "id,department_id,staff_id,phone,status,sent_at,opened_at,submitted_at,dispatch_token_expires_at,created_at,updated_at,meta,staff_people(full_name),ops_departments(name)",
        )
        .eq("restaurant_id", currentRestaurantId)
        .order("created_at", { ascending: false });

      if (deliveryError) {
        setReadError("Non riesco a leggere i rientri dei reparti. Controlla i permessi del database e riprova.");
      }

      const nextDeliveries: DeliveryRow[] = Array.isArray(deliveryData)
        ? deliveryData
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
                submitted_at: safeStr(row?.submitted_at) || null,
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

      const today = toLocalDateInputValue(new Date());
      const { data: sheetData } = await (supabase as any)
        .from("ops_reorder_purchase_sheets")
        .select("id,public_token,meta,updated_at")
        .eq("restaurant_id", currentRestaurantId)
        .eq("service_date", today)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      setPurchaseSheet(normalizePurchaseSheet(sheetData));

      const { data: candidateData } = await (supabase as any)
        .from("restaurant_reorder_item_candidates")
        .select(
          "id,department_key,department_label,item_label,item_source,confidence,reason,status,source_file_name,created_at",
        )
        .eq("restaurant_id", currentRestaurantId)
        .in("status", ["candidate", "confirmed"])
        .order("created_at", { ascending: false })
        .limit(80);

      const nextCandidates: ReorderCandidate[] = Array.isArray(candidateData)
        ? candidateData
            .map((row) => ({
              id: safeStr(row?.id),
              department_key: safeStr(row?.department_key) || null,
              department_label: safeStr(row?.department_label) || null,
              item_label: cleanReorderLabel(row?.item_label) || null,
              item_source: safeStr(row?.item_source) || null,
              confidence: safeStr(row?.confidence) || null,
              reason: safeStr(row?.reason) || null,
              status: safeStr(row?.status) || null,
              source_file_name: safeStr(row?.source_file_name) || null,
              created_at: safeStr(row?.created_at) || null,
            }))
            .filter((row) => row.id && row.item_label)
            .filter(looksLikeUsableCandidate)
        : [];

      setReorderCandidates(nextCandidates);
      setLoading(false);
    }

    void loadAll();
  }, [restaurantId]);

  useEffect(() => {
    if (!restaurantId) return;

    const channel = (supabase as any)
      .channel(`reorder-purchase-sheet:${restaurantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "ops_reorder_purchase_sheets",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => {
          void refreshPurchaseSheet();
        },
      )
      .subscribe();

    return () => {
      void (supabase as any).removeChannel(channel);
    };
  }, [refreshPurchaseSheet, restaurantId]);

  async function refreshDeliveries() {
    if (!restaurantId) return;

    setRefreshing(true);
    setReadError("");

    const { data: staffData } = await supabase
      .from("staff_people")
      .select("id,department_id,full_name,phone")
      .eq("restaurant_id", restaurantId)
      .order("full_name", { ascending: true });

    const nextStaffPeople = Array.isArray(staffData)
      ? staffData
          .filter(
            (row): row is {
              id: string;
              department_id: string | null;
              full_name: string;
              phone: string | null;
            } =>
              !!row &&
              typeof row.id === "string" &&
              typeof row.full_name === "string",
          )
          .map((row) => ({
            id: row.id,
            department_id: safeStr(row.department_id) || null,
            full_name: row.full_name,
            phone: safeStr(row.phone) || null,
          }))
      : [];

    setStaffPeople(nextStaffPeople);

    const { data: deliveryData, error: deliveryError } = await supabase
      .from("ops_reorder_deliveries")
      .select(
        "id,department_id,staff_id,phone,status,sent_at,opened_at,submitted_at,dispatch_token_expires_at,created_at,updated_at,meta,staff_people(full_name),ops_departments(name)",
      )
      .eq("restaurant_id", restaurantId)
      .order("created_at", { ascending: false });

    if (deliveryError) {
      setReadError("Non riesco a leggere i rientri dei reparti. Controlla i permessi del database e riprova.");
    }

    const nextDeliveries: DeliveryRow[] = Array.isArray(deliveryData)
      ? deliveryData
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
              submitted_at: safeStr(row?.submitted_at) || null,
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

    const today = toLocalDateInputValue(new Date());
    const { data: sheetData } = await (supabase as any)
      .from("ops_reorder_purchase_sheets")
      .select("id,public_token,meta,updated_at")
      .eq("restaurant_id", restaurantId)
      .eq("service_date", today)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    setPurchaseSheet(normalizePurchaseSheet(sheetData));

    const { data: candidateData } = await (supabase as any)
      .from("restaurant_reorder_item_candidates")
      .select(
        "id,department_key,department_label,item_label,item_source,confidence,reason,status,source_file_name,created_at",
      )
      .eq("restaurant_id", restaurantId)
      .in("status", ["candidate", "confirmed"])
      .order("created_at", { ascending: false })
      .limit(80);

    const nextCandidates: ReorderCandidate[] = Array.isArray(candidateData)
      ? candidateData
          .map((row) => ({
            id: safeStr(row?.id),
            department_key: safeStr(row?.department_key) || null,
            department_label: safeStr(row?.department_label) || null,
            item_label: cleanReorderLabel(row?.item_label) || null,
            item_source: safeStr(row?.item_source) || null,
            confidence: safeStr(row?.confidence) || null,
            reason: safeStr(row?.reason) || null,
            status: safeStr(row?.status) || null,
            source_file_name: safeStr(row?.source_file_name) || null,
            created_at: safeStr(row?.created_at) || null,
          }))
          .filter((row) => row.id && row.item_label)
          .filter(looksLikeUsableCandidate)
      : [];

    setReorderCandidates(nextCandidates);
    setRefreshing(false);
  }

  function updateDraftRow(
    deptId: string,
    index: number,
    key: "label" | "qty",
    value: string,
  ) {
    setDraft((current) => {
      const rows = [...(current[deptId] || [])];
      rows[index] = {
        ...(rows[index] || { id: draftLineId(), label: "", qty: "" }),
        [key]: value,
      };

      return {
        ...current,
        [deptId]: rows,
      };
    });
  }

  function addDraftRow(deptId: string) {
    setDraft((current) => ({
      ...current,
      [deptId]: [
        ...(current[deptId] || []),
        { id: draftLineId(), label: "", qty: "" },
      ],
    }));
  }

  function removeDraftRow(deptId: string, index: number) {
    setDraft((current) => {
      const rows = [...(current[deptId] || [])];
      rows.splice(index, 1);

      return {
        ...current,
        [deptId]: rows,
      };
    });
  }

  function addLineToDraft(deptId: string | null, label: string, qty = "") {
    const cleanLabel = safeStr(label);
    if (!deptId || !cleanLabel) return;

    setDraft((current) => {
      const previous = current[deptId] || [];
      const exists = previous.some(
        (row) => safeStr(row.label).toLowerCase() === cleanLabel.toLowerCase(),
      );

      return {
        ...current,
        [deptId]: exists
          ? previous
          : [...previous, { id: draftLineId(), label: cleanLabel, qty: safeStr(qty) }],
      };
    });
  }

  function addPurchaseItemToDraft(item: PurchaseItem) {
    item.requests.forEach((request) => {
      const department = departments.find((dept) => dept.name === request.departmentName);
      addLineToDraft(department?.id || null, item.article, request.qty);
    });
    setActiveTab("draft");
  }

  function purchaseTokenFromSheet() {
    const publicUrl = purchaseSheet?.publicUrl || "";
    if (!isPurchaseChecklistUrl(publicUrl)) return "";
    try {
      const url = new URL(publicUrl, window.location.origin);
      return decodeURIComponent(url.pathname.replace(/^\/ra\//, "").split("/")[0] || "");
    } catch {
      return decodeURIComponent(publicUrl.replace(/^\/ra\//, "").split("/")[0] || "");
    }
  }

  async function savePurchaseChecklistItem(
    itemId: string,
    checked: boolean,
    note = purchaseNotes[itemId] || "",
  ) {
    const token = purchaseTokenFromSheet();
    if (!token) return;

    const res = await fetch(`/api/public/reorder-purchase/${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({
        itemId,
        checked,
        note,
      }),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.ok) {
      await refreshPurchaseSheet();
    }
  }

  function togglePurchaseChecked(itemId: string) {
    const nextChecked = !purchaseChecked[itemId];
    setPurchaseChecked((current) => ({ ...current, [itemId]: nextChecked }));
    void savePurchaseChecklistItem(itemId, nextChecked);
  }

  function togglePurchaseCategory(category: string) {
    setPurchaseOpenCategories((current) => ({
      ...current,
      [category]: !(current[category] ?? true),
    }));
  }

  function setAllPurchaseCategories(open: boolean) {
    setPurchaseOpenCategories((current) => {
      const next = { ...current };
      purchaseGroups.forEach((group) => {
        next[group.category] = open;
      });
      return next;
    });
  }

  function confirmVisiblePurchases() {
    setPurchaseChecked((current) => {
      const next = { ...current };
      filteredPurchaseItems.forEach((item) => {
        next[item.id] = true;
      });
      return next;
    });
    filteredPurchaseItems.forEach((item) => {
      void savePurchaseChecklistItem(item.id, true);
    });
  }

  async function updateCandidateStatus(candidateId: string, status: "confirmed" | "ignored") {
    const { error } = await (supabase as any)
      .from("restaurant_reorder_item_candidates")
      .update({ status })
      .eq("id", candidateId);

    if (error) return;

    setReorderCandidates((current) =>
      status === "ignored"
        ? current.filter((candidate) => candidate.id !== candidateId)
        : current.map((candidate) =>
            candidate.id === candidateId ? { ...candidate, status } : candidate,
          ),
    );
  }

  function departmentTargetsForCandidate(candidate: ReorderCandidate) {
    const key = safeStr(candidate.department_key).toLowerCase();
    const label = safeStr(candidate.department_label).toLowerCase();
    const haystack = `${key} ${label}`;

    const matches = departments.filter((dept) => {
      const deptName = dept.name.toLowerCase();
      if (key === "shared") {
        return deptName.includes("cucina") || deptName.includes("pizzeria");
      }
      if (haystack.includes("kitchen")) return deptName.includes("cucina");
      if (haystack.includes("pizzeria")) return deptName.includes("pizzeria");
      if (haystack.includes("bar")) return deptName.includes("bar");
      if (haystack.includes("dining")) {
        return deptName.includes("sala") || deptName.includes("servizio");
      }
      return deptName.includes(label);
    });

    return matches.length ? matches : [];
  }

  function addCandidateToDraft(candidate: ReorderCandidate) {
    const label = safeStr(candidate.item_label);
    if (!label) return;

    const availableTargets = departmentTargetsForCandidate(candidate);
    const selectedTargetId = safeStr(candidateTarget[candidate.id]) || availableTargets[0]?.id || "";
    const targets = selectedTargetId
      ? departments.filter((dept) => dept.id === selectedTargetId)
      : availableTargets;
    if (!targets.length) return;
    const qty = safeStr(candidateQty[candidate.id]);

    targets.forEach((dept) => addLineToDraft(dept.id, label, qty));
  }

  function buildPrintHref(mode: "history" | "purchase" | "article") {
    const params = new URLSearchParams();
    const today = toLocalDateInputValue(new Date());

    if (mode !== "history") {
      params.set("mode", mode);
    }
    if (selectedDepartmentId !== "all") {
      params.set("department", selectedDepartmentId);
    }
    if (safeStr(searchText)) {
      params.set("q", safeStr(searchText));
    }
    if (mode === "article" && safeStr(articleText)) {
      params.set("article", safeStr(articleText));
    }
    if (mode === "purchase") {
      params.set("print", "1");
      params.set("from", today);
      params.set("to", today);
    } else if (dateFrom) {
      params.set("from", dateFrom);
    }
    if (mode !== "purchase" && dateTo) {
      params.set("to", dateTo);
    }

    return `/admin/reorders/print${params.toString() ? `?${params.toString()}` : ""}`;
  }

  function openHistoryPrint() {
    window.open(buildPrintHref("history"), "_blank", "noopener,noreferrer");
  }

  function openPurchasePrint() {
    window.open(buildPrintHref("purchase"), "_blank", "noopener,noreferrer");
  }

  function isPurchaseChecklistUrl(value: string) {
    if (!value) return false;
    try {
      const url = new URL(value, window.location.origin);
      return url.pathname.startsWith("/ra/");
    } catch {
      return value.startsWith("/ra/");
    }
  }

  async function getPurchaseChecklistUrl() {
    const currentUrl = purchaseSheet?.publicUrl || "";
    if (isPurchaseChecklistUrl(currentUrl)) return currentUrl;
    const nextUrl = (await createPurchaseChecklistLink()) || "";
    return isPurchaseChecklistUrl(nextUrl) ? nextUrl : "";
  }

  async function openPurchaseChecklist() {
    const publicUrl = await getPurchaseChecklistUrl();
    if (!publicUrl) return;
    window.open(publicUrl, "_blank", "noopener,noreferrer");
  }

  function openArticlePrint() {
    window.open(buildPrintHref("article"), "_blank", "noopener,noreferrer");
  }

  function buildWhatsappMessage() {
    const lines: string[] = [];

    lines.push("RIORDINO REPARTI");
    lines.push("");

    departments.forEach((dept) => {
      const rows = draft[dept.id] || [];
      const filledRows = rows.filter((row) => safeStr(row.label));
      if (!filledRows.length) return;

      lines.push(dept.name.toUpperCase());
      filledRows.forEach((row) => {
        lines.push(`- ${safeStr(row.label)}${safeStr(row.qty) ? ` · ${safeStr(row.qty)}` : ""}`);
      });
      lines.push("");
    });

    return encodeURIComponent(lines.join("\n"));
  }

  function buildTelegramDraftMessage() {
    const lines: string[] = [];

    lines.push("RIORDINO REPARTI");
    lines.push("");

    let includedCount = 0;

    departments.forEach((dept) => {
      const rows = draft[dept.id] || [];
      const filledRows = rows.filter((row) => safeStr(row.label));
      if (!filledRows.length) return;

      includedCount += 1;
      lines.push(dept.name.toUpperCase());
      filledRows.forEach((row) => {
        lines.push(`- ${safeStr(row.label)}${safeStr(row.qty) ? ` · ${safeStr(row.qty)}` : ""}`);
      });
      lines.push("");
    });

    if (includedCount === 0) {
      lines.push("Nessuna aggiunta manuale compilata al momento.");
    }

    return lines.join("\n");
  }

  function openWhatsapp() {
    const msg = buildWhatsappMessage();
    const url = `https://wa.me/?text=${msg}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function buildPurchaseShareMessage(publicUrlOverride?: string) {
    const purchaseUrl = isPurchaseChecklistUrl(publicUrlOverride || "")
      ? publicUrlOverride || ""
      : "";

    return purchaseUrl;
  }

  async function openPurchaseWhatsapp() {
    const publicUrl = await getPurchaseChecklistUrl();
    if (!publicUrl) return;
    const url = `https://wa.me/?text=${encodeURIComponent(buildPurchaseShareMessage(publicUrl))}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function openPurchaseTelegram() {
    const publicUrl = await getPurchaseChecklistUrl();
    if (!publicUrl) return;
    const url = telegramShareUrl(buildPurchaseShareMessage(publicUrl));
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function createPurchaseChecklistLink() {
    if (!restaurantId) {
      setPurchaseSheetError("Ristorante non disponibile.");
      return null;
    }

    const items = allPurchaseGroups.flatMap((group) => {
      const style = REORDER_CATEGORY_STYLES[group.category];
      return group.rows.map((item) => ({
        id: item.id,
        category: item.category,
        categoryLabel: style?.label || item.category,
        categoryIcon: style?.icon || "📦",
        article: item.article,
        qty: item.qty,
        departments: item.departments,
      }));
    });

    if (!items.length) {
      setPurchaseSheetError("Nessun articolo nel foglio acquisti di oggi.");
      return null;
    }

    setPurchaseSheetSending(true);
    setPurchaseSheetError("");

    const res = await fetch("/api/admin/reorders/purchase-sheet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ restaurantId, items }),
    });
    const json = await res.json().catch(() => null);

    setPurchaseSheetSending(false);

    if (!res.ok || !json?.ok) {
      setPurchaseSheetError(safeStr(json?.error) || "Non sono riuscito a creare il link spunta.");
      return null;
    }

    const sheet = json.sheet;
    const publicUrl = safeStr(sheet?.public_url);
    if (!isPurchaseChecklistUrl(publicUrl)) {
      setPurchaseSheetError("Non sono riuscito a creare il link spunta.");
      return null;
    }
    setPurchaseSheet({
      id: safeStr(sheet?.id),
      publicUrl,
      checklist: normalizePurchaseSheet(sheet)?.checklist || {},
      updatedAt: safeStr(sheet?.updated_at) || null,
    });
    return publicUrl;
  }

  function openTelegramDraftShare() {
    const msg = buildTelegramDraftMessage();
    const url = telegramShareUrl(msg);
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function buildTelegramDeliveryMessage(row: DeliveryRow) {
    const reply = normalizeReply(row.meta);
    const audience = deliveryAudience(row.meta, row.department_name);
    const dispatch = isPlainObject(row.meta?.dispatch) ? row.meta.dispatch : null;
    const dispatchUrl =
      safeStr(dispatch?.dispatch_url) ||
      safeStr(dispatch?.url) ||
      safeStr(dispatch?.public_url);

    const lines: string[] = [];

    lines.push(`Riordino reparto: ${audience}`);
    lines.push(`Stato: ${statusLabel(row.status)}`);

    const lastUpdate = firstUsefulDate(row, reply);
    if (lastUpdate) {
      lines.push(`Ultimo aggiornamento: ${fmtDateTime(lastUpdate)}`);
    }

    if (reply?.summary) {
      lines.push("");
      lines.push("Riassunto");
      lines.push(reply.summary);
    }

    if (Array.isArray(reply?.items) && reply.items.length > 0) {
      lines.push("");
      lines.push("Articoli richiesti");
      reply.items.slice(0, 12).forEach((item) => {
        const label = safeStr(item.label) || "Articolo";
        const qty = safeStr(item.qty);
        lines.push(`- ${label}${qty ? ` · ${qty}` : ""}`);
      });
    }

    if (reply?.notes) {
      lines.push("");
      lines.push("Note reparto");
      lines.push(reply.notes);
    }

    if (dispatchUrl) {
      lines.push("");
      lines.push("Apri modulo reparto");
      lines.push(dispatchUrl);
    }

    return lines.join("\n");
  }

  function openTelegramHistoryShare(row: DeliveryRow) {
    const msg = buildTelegramDeliveryMessage(row);
    const url = telegramShareUrl(msg);
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function applyQuickRange(days: number) {
    const now = new Date();
    const to = toLocalDateInputValue(now);
    const fromDate = new Date(now);
    fromDate.setDate(fromDate.getDate() - days + 1);
    const from = toLocalDateInputValue(fromDate);
    setDateFrom(from);
    setDateTo(to);
  }

  function clearFilters() {
    setSelectedDepartmentId("all");
    setSearchText("");
    setArticleText("");
    setDateFrom("");
    setDateTo("");
  }

  const filteredDeliveries = useMemo(() => {
    const search = safeStr(searchText).toLowerCase();
    const article = safeStr(articleText).toLowerCase();
    const fromMs = startOfDayMs(dateFrom);
    const toMs = endOfDayMs(dateTo);

    return deliveries.filter((row) => {
      if (selectedDepartmentId !== "all" && row.department_id !== selectedDepartmentId) {
        return false;
      }

      const reply = normalizeReply(row.meta);
      const audience = deliveryAudience(row.meta, row.department_name);

      const referenceDate = firstUsefulDate(row, reply);
      const referenceMs = referenceDate ? new Date(referenceDate).getTime() : NaN;

      if (fromMs !== null) {
        if (!Number.isFinite(referenceMs) || referenceMs < fromMs) return false;
      }

      if (toMs !== null) {
        if (!Number.isFinite(referenceMs) || referenceMs > toMs) return false;
      }

      const articleHaystack = Array.isArray(reply?.items)
        ? reply.items
            .flatMap((item) => [item.label, item.qty])
            .map((value) => safeStr(value).toLowerCase())
            .filter(Boolean)
            .join(" ")
        : "";

      if (article && !articleHaystack.includes(article)) {
        return false;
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
  }, [deliveries, selectedDepartmentId, searchText, articleText, dateFrom, dateTo]);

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

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedDepartmentId !== "all") count += 1;
    if (safeStr(searchText)) count += 1;
    if (safeStr(articleText)) count += 1;
    if (dateFrom) count += 1;
    if (dateTo) count += 1;
    return count;
  }, [selectedDepartmentId, searchText, articleText, dateFrom, dateTo]);

  const manualDraftCount = useMemo(() => {
    return departments.reduce((acc, dept) => {
      return (draft[dept.id] || []).some((row) => safeStr(row.label)) ? acc + 1 : acc;
    }, 0);
  }, [departments, draft]);

  const candidateGroups = useMemo(() => {
    const groups = new Map<string, ReorderCandidate[]>();

    reorderCandidates.forEach((candidate) => {
      const label = safeStr(candidate.department_label) || "Da assegnare";
      groups.set(label, [...(groups.get(label) || []), candidate]);
    });

    return Array.from(groups.entries()).map(([label, items]) => ({ label, items }));
  }, [reorderCandidates]);

  const confirmedCandidateCount = useMemo(
    () => reorderCandidates.filter((candidate) => safeStr(candidate.status) === "confirmed").length,
    [reorderCandidates],
  );

  const candidateSummaryForNora = useMemo(() => {
    if (!candidateGroups.length) return "Nessun articolo proposto dai listini.";

    return candidateGroups
      .map((group) => {
        const items = group.items
          .slice(0, 10)
          .map((item) => `${safeStr(item.item_label)} (${candidateStatusLabel(item.status)})`)
          .join(", ");
        return `${group.label}: ${items}`;
      })
      .join("\n");
  }, [candidateGroups]);

  const dispatchStaffOptions = useMemo(() => {
    if (!dispatchDraft.departmentId) return [];
    return staffPeople.filter((person) => person.department_id === dispatchDraft.departmentId);
  }, [dispatchDraft.departmentId, staffPeople]);

  const selectedDispatchDepartment = useMemo(
    () => departments.find((dept) => dept.id === dispatchDraft.departmentId) ?? null,
    [departments, dispatchDraft.departmentId],
  );

  const selectedDispatchStaff = useMemo(
    () => staffPeople.find((person) => person.id === dispatchDraft.staffId) ?? null,
    [dispatchDraft.staffId, staffPeople],
  );
  const todayInputValue = useMemo(() => toLocalDateInputValue(new Date()), []);

  useEffect(() => {
    if (!dispatchDraft.departmentId && departments.length > 0) {
      const firstDepartment = departments[0];
      const firstStaff = staffPeople.find((person) => person.department_id === firstDepartment.id);
      setDispatchDraft({
        departmentId: firstDepartment.id,
        staffId: firstStaff?.id ?? "",
        phone: firstStaff?.phone ?? "",
      });
      return;
    }

    if (!dispatchDraft.departmentId) return;

    const currentStaffStillValid = staffPeople.some(
      (person) =>
        person.id === dispatchDraft.staffId &&
        person.department_id === dispatchDraft.departmentId,
    );

    if (!currentStaffStillValid) {
      const firstStaff = staffPeople.find(
        (person) => person.department_id === dispatchDraft.departmentId,
      );
      setDispatchDraft((current) => ({
        ...current,
        staffId: firstStaff?.id ?? "",
        phone: firstStaff?.phone ?? "",
      }));
    }
  }, [departments, dispatchDraft.departmentId, dispatchDraft.staffId, staffPeople]);

  const purchaseRows = useMemo<PurchaseRow[]>(() => {
    const todayStartMs = startOfDayMs(todayInputValue);
    const todayEndMs = endOfDayMs(todayInputValue);

    return deliveries.flatMap((row) => {
      const reply = normalizeReply(row.meta);
      if (!Array.isArray(reply?.items) || reply.items.length === 0) return [];

      const submittedAt = reply.submitted_at || row.submitted_at || row.updated_at || null;
      const submittedMs = submittedAt ? new Date(submittedAt).getTime() : NaN;
      if (
        todayStartMs !== null &&
        todayEndMs !== null &&
        (!Number.isFinite(submittedMs) || submittedMs < todayStartMs || submittedMs > todayEndMs)
      ) {
        return [];
      }

      const departmentName = deliveryAudience(row.meta, row.department_name);
      return reply.items
        .map((item, index) => {
          const article = safeStr(item.label);
          if (!article) return null;

          return {
            id: `${row.id}:${index}:${article}`,
            deliveryId: row.id,
            departmentId: row.department_id,
            departmentName,
            staffName: row.staff_name || reply.sender_name || null,
            category: safeStr(item.category) || "Senza categoria",
            article,
            qty: safeStr(item.qty),
            submittedAt,
          };
        })
        .filter(Boolean) as PurchaseRow[];
    });
  }, [deliveries, todayInputValue]);

  const allPurchaseGroups = groupPurchaseRows(purchaseRows);
  const purchaseGroups = (() => {
    const search = normalizePurchaseName(purchaseSearch);
    const filteredItems = allPurchaseGroups.flatMap((group) => group.rows).filter((item) => {
      if (purchaseCategoryFilter !== "all" && item.category !== purchaseCategoryFilter) {
        return false;
      }
      if (
        purchaseDepartmentFilter !== "all" &&
        !item.departments.includes(purchaseDepartmentFilter)
      ) {
        return false;
      }
      if (search && !normalizePurchaseName(item.article).includes(search)) return false;
      return true;
    });

    const groups = new Map<string, PurchaseItem[]>();
    filteredItems.forEach((item) => {
      groups.set(item.category, [...(groups.get(item.category) || []), item]);
    });

    const ordered = REORDER_CATEGORY_ORDER.map((category) => ({
      category,
      rows: groups.get(category) || [],
    }));
    const known = new Set(REORDER_CATEGORY_ORDER);
    const extra = Array.from(groups.entries())
      .filter(([category]) => !known.has(category as (typeof REORDER_CATEGORY_ORDER)[number]))
      .map(([category, rows]) => ({ category, rows }));

    return [...ordered, ...extra];
  })();

  const filteredPurchaseItems = purchaseGroups.flatMap((group) => group.rows);

  const purchaseDepartments = useMemo(() => {
    return Array.from(new Set(purchaseRows.map((row) => row.departmentName).filter(Boolean))).sort(
      (a, b) => a.localeCompare(b, "it"),
    );
  }, [purchaseRows]);

  const purchaseDepartmentsCount = new Set(filteredPurchaseItems.flatMap((item) => item.departments)).size;
  const purchaseCategoriesCount = new Set(filteredPurchaseItems.map((item) => item.category)).size;
  const purchaseConfirmedCount = filteredPurchaseItems.filter((item) => purchaseChecked[item.id]).length;
  const purchaseStats = {
    total: filteredPurchaseItems.length,
    categories: purchaseCategoriesCount,
    departments: purchaseDepartmentsCount,
    confirmed: purchaseConfirmedCount,
  };

  useEffect(() => {
    if (!purchaseSheet) return;
    setPurchaseChecked(() => {
      const next: Record<string, boolean> = {};
      Object.entries(purchaseSheet.checklist).forEach(([itemId, state]) => {
        if (state.checked === true) next[itemId] = true;
      });
      return next;
    });
    setPurchaseNotes(() => {
      const next: Record<string, string> = {};
      Object.entries(purchaseSheet.checklist).forEach(([itemId, state]) => {
        if (safeStr(state.note)) next[itemId] = safeStr(state.note);
      });
      return next;
    });
  }, [purchaseSheet]);

  const departmentReturns = useMemo<DepartmentReturnRow[]>(() => {
    return deliveries
      .map((row) => {
        const reply = normalizeReply(row.meta);
        const isSubmitted = safeStr(row.status).toLowerCase() === "submitted";
        if (!reply && !isSubmitted && !row.submitted_at) return null;

        const itemCount = Array.isArray(reply?.items) ? reply.items.length : 0;
        const summary =
          safeStr(reply?.summary) ||
          safeStr(reply?.notes) ||
          (itemCount > 0 ? `${itemCount} articoli ricevuti` : "Risposta ricevuta");

        return {
          id: row.id,
          departmentName: deliveryAudience(row.meta, row.department_name),
          staffName: row.staff_name || reply?.sender_name || null,
          summary,
          itemCount,
          submittedAt: row.submitted_at || reply?.submitted_at || row.updated_at || null,
        };
      })
      .filter(Boolean) as DepartmentReturnRow[];
  }, [deliveries]);

  const todaysDepartmentReturns = useMemo(() => {
    const todayStartMs = startOfDayMs(todayInputValue);
    const todayEndMs = endOfDayMs(todayInputValue);

    return departmentReturns.filter((row) => {
      const submittedMs = row.submittedAt ? new Date(row.submittedAt).getTime() : NaN;
      return (
        todayStartMs !== null &&
        todayEndMs !== null &&
        Number.isFinite(submittedMs) &&
        submittedMs >= todayStartMs &&
        submittedMs <= todayEndMs
      );
    });
  }, [departmentReturns, todayInputValue]);

  const purchaseSummaryForNora = (() => {
    const filledGroups = purchaseGroups
      .map((group) => {
        const rows = group.rows
          .slice(0, 12)
          .map(
            (row) =>
              `${row.qty || "quantità non indicata"} · ${row.article} · ${row.departments.join(
                " + ",
              )}`,
          );
        return rows.length ? `${group.category}: ${rows.join("; ")}` : "";
      })
      .filter(Boolean);

    return filledGroups.length
      ? filledGroups.join("\n")
      : "Nessun articolo rientrato oggi dai reparti.";
  })();

  const returnsSummaryForNora = useMemo(() => {
    if (!todaysDepartmentReturns.length) return "Nessun rientro ricevuto oggi dai link reparto.";
    return todaysDepartmentReturns
      .slice(0, 12)
      .map(
        (row) =>
          `${row.departmentName} · ${row.itemCount} articoli · ${row.summary} · ${fmtDateTime(
            row.submittedAt,
          )}`,
      )
      .join("\n");
  }, [todaysDepartmentReturns]);

  const reorderNoraPrompt = useMemo(
    () =>
      `Leggi il centro riordini e aiutami a chiuderlo senza confusione.

Rientri dai reparti:
${returnsSummaryForNora}

Foglio acquisti per categoria:
${purchaseSummaryForNora}

Articoli letti da menu e listini, solo come candidati da verificare:
${candidateSummaryForNora}

Dimmi cosa controllare subito, cosa manca, cosa posso stampare e se ci sono doppioni tra reparti.`,
    [candidateSummaryForNora, purchaseSummaryForNora, returnsSummaryForNora],
  );

  async function sendReorderDispatch() {
    if (!dispatchDraft.departmentId || !dispatchDraft.staffId) {
      setDispatchError("Scegli reparto e persona a cui mandare il modulo.");
      return;
    }

    setDispatchSending(true);
    setDispatchError("");
    setDispatchResult(null);

    try {
      const res = await fetch("/api/admin/reorders/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          departmentId: dispatchDraft.departmentId,
          staffId: dispatchDraft.staffId,
          phone: dispatchDraft.phone,
          dispatchExpiryHours: 72,
        }),
      });

      const json = await res.json().catch(() => null);
      const url = safeStr(json?.delivery?.dispatch_url);

      if (!res.ok || !json?.ok || !url) {
        setDispatchError(safeStr(json?.error) || "Non sono riuscito a creare il link.");
        setDispatchSending(false);
        return;
      }

      setDispatchResult({
        url,
        departmentName: selectedDispatchDepartment?.name || "Reparto",
        staffName: selectedDispatchStaff?.full_name || "Incaricato",
        phone: dispatchDraft.phone || selectedDispatchStaff?.phone || "",
      });
      setDispatchSending(false);
      void refreshDeliveries();
    } catch {
      setDispatchError("Non sono riuscito a creare il link in questo momento.");
      setDispatchSending(false);
    }
  }

  function openDispatchWhatsapp() {
    if (!dispatchResult) return;

    const lines = [
      `Ciao ${dispatchResult.staffName},`,
      `ti mando il modulo riordino per ${dispatchResult.departmentName}.`,
      "Scrivi solo quello che serve davvero, con quantità.",
      "",
      dispatchResult.url,
    ];

    const phone = dispatchResult.phone.replace(/[^\d+]/g, "");
    const text = encodeURIComponent(lines.join("\n"));
    const href = phone ? `https://wa.me/${phone.replace(/^\+/, "")}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(href, "_blank", "noopener,noreferrer");
  }

  async function copyDispatchLink() {
    if (!dispatchResult?.url || typeof navigator === "undefined") return;
    await navigator.clipboard?.writeText(dispatchResult.url);
  }

  if (loading) {
    return <div className="p-8 text-white">Caricamento riordini...</div>;
  }

  return (
    <div className="space-y-8 p-8 text-white">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Riordino reparti</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Centro unico per raccogliere, controllare, cercare e stampare i riordini dei reparti.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => void refreshDeliveries()}
            className="flex items-center gap-2 rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2 text-sm hover:bg-neutral-800"
          >
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
            Aggiorna
          </button>

          <button
            onClick={openHistoryPrint}
            className="flex items-center gap-2 rounded-lg bg-neutral-800 px-4 py-2 hover:bg-neutral-700"
          >
            <FileText size={16} />
            Storico stampa
          </button>

          <button
            onClick={() => void openPurchaseChecklist()}
            disabled={purchaseSheetSending}
            className="flex items-center gap-2 rounded-lg bg-cyan-700 px-4 py-2 hover:bg-cyan-600"
          >
            <CheckCircle2 size={16} />
            Spunta digitale
          </button>

          <button
            onClick={openArticlePrint}
            className="flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 hover:bg-indigo-600"
          >
            <Rows3 size={16} />
            Storico articolo
          </button>

          <button
            onClick={openPurchaseTelegram}
            className="flex items-center gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2 hover:bg-sky-500/20"
          >
            <SendHorizonal size={16} />
            Telegram foglio
          </button>

          <button
            onClick={openPurchaseWhatsapp}
            className="flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 hover:bg-green-500"
          >
            <Send size={16} />
            WhatsApp foglio
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
        <div className="rounded-xl border border-neutral-800 bg-neutral-900 p-4">
          <div className="text-xs uppercase tracking-wide text-neutral-500">Totali</div>
          <div className="mt-2 text-2xl font-bold text-white">{stats.total}</div>
        </div>

        <div className="rounded-xl border border-emerald-900/50 bg-emerald-950/40 p-4">
          <div className="text-xs uppercase tracking-wide text-emerald-300/70">Compilati</div>
          <div className="mt-2 text-2xl font-bold text-emerald-200">{stats.submitted}</div>
        </div>

        <div className="rounded-xl border border-cyan-900/50 bg-cyan-950/40 p-4">
          <div className="text-xs uppercase tracking-wide text-cyan-300/70">Aperti</div>
          <div className="mt-2 text-2xl font-bold text-cyan-200">{stats.opened}</div>
        </div>

        <div className="rounded-xl border border-sky-900/50 bg-sky-950/40 p-4">
          <div className="text-xs uppercase tracking-wide text-sky-300/70">Inviati</div>
          <div className="mt-2 text-2xl font-bold text-sky-200">{stats.sent}</div>
        </div>

        <div className="rounded-xl border border-rose-900/50 bg-rose-950/40 p-4">
          <div className="text-xs uppercase tracking-wide text-rose-300/70">Da verificare</div>
          <div className="mt-2 text-2xl font-bold text-rose-200">{stats.failed}</div>
        </div>
      </div>

      {readError ? (
        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          {readError}
        </div>
      ) : null}

      <section className="grid gap-4 xl:grid-cols-3">
        <a
          href="#send-reorder-link"
          className="rounded-2xl border border-cyan-500/20 bg-cyan-950/20 p-5 transition hover:border-cyan-300/40 hover:bg-cyan-950/30"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-100">
              <SendHorizonal size={17} />
            </div>
            <span className="rounded-full border border-cyan-500/20 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-100">
              1
            </span>
          </div>
          <div className="mt-4 text-base font-semibold text-white">Manda il link</div>
          <p className="mt-1 text-sm leading-6 text-cyan-50/75">
            Scegli reparto e persona, poi invia il modulo da compilare.
          </p>
        </a>

        <a
          href="#department-returns"
          className="rounded-2xl border border-emerald-500/20 bg-emerald-950/20 p-5 transition hover:border-emerald-300/40 hover:bg-emerald-950/30"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-100">
              <CheckCircle2 size={17} />
            </div>
            <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-100">
              {todaysDepartmentReturns.length}
            </span>
          </div>
          <div className="mt-4 text-base font-semibold text-white">Controlla i rientri</div>
          <p className="mt-1 text-sm leading-6 text-emerald-50/75">
            Qui compaiono risposte, note e articoli mandati dai reparti.
          </p>
        </a>

        <a
          href="#purchase-sheet"
          className="rounded-2xl border border-indigo-500/20 bg-indigo-950/20 p-5 transition hover:border-indigo-300/40 hover:bg-indigo-950/30"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-100">
              <ShoppingCart size={17} />
            </div>
            <span className="rounded-full border border-indigo-500/20 bg-indigo-500/10 px-2.5 py-1 text-xs text-indigo-100">
              {purchaseRows.length}
            </span>
          </div>
          <div className="mt-4 text-base font-semibold text-white">Prepara il foglio acquisti</div>
          <p className="mt-1 text-sm leading-6 text-indigo-50/75">
            Porta gli articoli utili nelle aggiunte manuali e stampali per comprare.
          </p>
        </a>
      </section>

      <section className="rounded-2xl border border-violet-500/20 bg-violet-950/20 p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-violet-100">
              <MessageCircle className="h-4 w-4" />
              Nora sui riordini
            </div>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-violet-50/75">
              Le mandi rientri, foglio acquisti e candidati da listino: ti restituisce cosa
              controllare, cosa manca e quali doppioni guardare prima di comprare.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openAssistant(reorderNoraPrompt)}
              className="inline-flex items-center gap-2 rounded-lg border border-violet-400/30 bg-violet-500/10 px-3 py-2 text-sm text-violet-100 hover:bg-violet-500/20"
            >
              <MessageCircle size={14} />
              Apri Nora
            </button>
            <button
              type="button"
              onClick={() => askAssistant(reorderNoraPrompt)}
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 hover:bg-neutral-800"
            >
              <ShoppingCart size={14} />
              Leggi priorità
            </button>
          </div>
        </div>
      </section>

      <section id="send-reorder-link" className="rounded-2xl border border-cyan-500/20 bg-cyan-950/20 p-5">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-cyan-100">
              <SendHorizonal className="h-4 w-4" />
              Invia modulo al reparto
            </div>
            <p className="mt-1 max-w-3xl text-sm text-cyan-50/75">
              Scegli reparto e persona: il link torna qui con articoli, quantità e note compilate.
            </p>
          </div>

          <div className="grid flex-1 gap-3 md:grid-cols-[1fr_1fr_1fr_auto]">
            <label className="block">
              <div className="mb-2 text-xs uppercase tracking-wide text-cyan-100/60">
                Reparto
              </div>
              <select
                value={dispatchDraft.departmentId}
                onChange={(event) => {
                  const departmentId = event.target.value;
                  const firstStaff = staffPeople.find(
                    (person) => person.department_id === departmentId,
                  );
                  setDispatchDraft({
                    departmentId,
                    staffId: firstStaff?.id ?? "",
                    phone: firstStaff?.phone ?? "",
                  });
                  setDispatchResult(null);
                  setDispatchError("");
                }}
                className="w-full rounded-lg border border-cyan-500/20 bg-neutral-950 px-3 py-2 text-sm text-white outline-none"
              >
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <div className="mb-2 text-xs uppercase tracking-wide text-cyan-100/60">
                Persona
              </div>
              <select
                value={dispatchDraft.staffId}
                onChange={(event) => {
                  const staffId = event.target.value;
                  const selected = staffPeople.find((person) => person.id === staffId);
                  setDispatchDraft((current) => ({
                    ...current,
                    staffId,
                    phone: selected?.phone ?? current.phone,
                  }));
                  setDispatchResult(null);
                  setDispatchError("");
                }}
                className="w-full rounded-lg border border-cyan-500/20 bg-neutral-950 px-3 py-2 text-sm text-white outline-none"
              >
                {dispatchStaffOptions.length ? (
                  dispatchStaffOptions.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.full_name}
                    </option>
                  ))
                ) : (
                  <option value="">Nessuna persona nel reparto</option>
                )}
              </select>
            </label>

            <label className="block">
              <div className="mb-2 text-xs uppercase tracking-wide text-cyan-100/60">
                Telefono
              </div>
              <input
                value={dispatchDraft.phone}
                onChange={(event) =>
                  setDispatchDraft((current) => ({ ...current, phone: event.target.value }))
                }
                placeholder="+39..."
                className="w-full rounded-lg border border-cyan-500/20 bg-neutral-950 px-3 py-2 text-sm text-white outline-none placeholder:text-neutral-500"
              />
            </label>

            <button
              type="button"
              onClick={() => void sendReorderDispatch()}
              disabled={dispatchSending || !dispatchDraft.departmentId || !dispatchDraft.staffId}
              className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-50 md:mt-7"
            >
              <Send size={15} />
              {dispatchSending ? "Creo link..." : "Crea link"}
            </button>
          </div>
        </div>

        {dispatchError ? (
          <div className="mt-4 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
            {dispatchError}
          </div>
        ) : null}

        {dispatchResult ? (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-cyan-400/20 bg-neutral-950/70 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white">
                Link pronto per {dispatchResult.departmentName}
              </div>
              <div className="mt-1 truncate text-sm text-cyan-100/80">{dispatchResult.url}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void copyDispatchLink()}
                className="rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-neutral-100 hover:bg-neutral-800"
              >
                Copia link
              </button>
              <button
                type="button"
                onClick={openDispatchWhatsapp}
                className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-3 py-2 text-sm text-white hover:bg-green-500"
              >
                <MessageCircle size={14} />
                Apri WhatsApp
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <section id="purchase-sheet" className="overflow-hidden rounded-2xl border border-neutral-700/80 bg-[#2b2c28]">
        <div className="flex flex-col gap-4 border-b border-neutral-700/70 p-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-xl">
            <div className="flex items-center gap-2 text-sm font-semibold text-neutral-300">
              <ShoppingCart className="h-4 w-4 text-cyan-200" />
              Foglio acquisti di oggi
            </div>
            <p className="mt-1 text-sm leading-6 text-neutral-300">
              Solo i rientri di oggi, raggruppati per categoria merceologica.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("draft")}
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-600 bg-neutral-900/40 px-4 py-2 text-sm font-semibold text-neutral-100 hover:bg-neutral-800"
            >
              <Plus size={15} />
              Aggiungi voce
            </button>
            <button
              type="button"
              onClick={openPurchasePrint}
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-600 bg-neutral-900/40 px-4 py-2 text-sm font-semibold text-neutral-100 hover:bg-neutral-800"
            >
              <FileText size={15} />
              Stampa
            </button>
            <button
              type="button"
              onClick={() => void openPurchaseChecklist()}
              disabled={purchaseSheetSending}
              className="inline-flex items-center gap-2 rounded-lg border border-cyan-400/30 bg-cyan-500/15 px-4 py-2 text-sm font-semibold text-cyan-50 hover:bg-cyan-500/25 disabled:opacity-60"
            >
              <CheckCircle2 size={15} />
              {purchaseSheetSending ? "Creo link..." : purchaseSheet ? "Apri spunta digitale" : "Crea spunta digitale"}
            </button>
            {purchaseSheet ? (
              <a
                href={purchaseSheet.publicUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-neutral-600 bg-neutral-900/40 px-4 py-2 text-sm font-semibold text-neutral-100 hover:bg-neutral-800"
              >
                <ShoppingCart size={15} />
                Apri spunta
              </a>
            ) : null}
            <button
              type="button"
              onClick={openPurchaseTelegram}
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-600 bg-neutral-900/40 px-4 py-2 text-sm font-semibold text-neutral-100 hover:bg-neutral-800"
            >
              <SendHorizonal size={15} />
              Telegram
            </button>
            <button
              type="button"
              onClick={openPurchaseWhatsapp}
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-600 bg-neutral-900/40 px-4 py-2 text-sm font-semibold text-neutral-100 hover:bg-neutral-800"
            >
              <MessageCircle size={15} />
              WhatsApp
            </button>
            <button
              type="button"
              onClick={confirmVisiblePurchases}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-4 py-2 text-sm font-semibold text-emerald-50 hover:bg-emerald-500/25"
            >
              <CheckCircle2 size={15} />
              Conferma acquisti
            </button>
          </div>
          {purchaseSheetError ? (
            <div className="mt-3 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-100 lg:col-span-2">
              {purchaseSheetError}
            </div>
          ) : null}
        </div>

        <div className="border-b border-neutral-700/70 p-5">
          <div className="grid gap-3 md:grid-cols-4">
            <div className="rounded-xl border border-neutral-600/70 bg-neutral-900/30 p-4">
              <div className="text-xs uppercase tracking-wide text-neutral-400">Voci totali</div>
              <div className="mt-1 text-3xl font-bold text-white">{purchaseStats.total}</div>
              <div className="text-sm text-neutral-300">Da acquistare</div>
            </div>
            <div className="rounded-xl border border-neutral-600/70 bg-neutral-900/30 p-4">
              <div className="text-xs uppercase tracking-wide text-neutral-400">Categorie</div>
              <div className="mt-1 text-3xl font-bold text-white">{purchaseStats.categories}</div>
              <div className="text-sm text-neutral-300">Con almeno 1 voce</div>
            </div>
            <div className="rounded-xl border border-neutral-600/70 bg-neutral-900/30 p-4">
              <div className="text-xs uppercase tracking-wide text-neutral-400">Reparti coinvolti</div>
              <div className="mt-1 text-3xl font-bold text-white">{purchaseStats.departments}</div>
              <div className="text-sm text-neutral-300">Hanno fatto richiesta</div>
            </div>
            <div className="rounded-xl border border-neutral-600/70 bg-neutral-900/30 p-4">
              <div className="text-xs uppercase tracking-wide text-neutral-400">Confermati</div>
              <div className="mt-1 text-3xl font-bold text-white">{purchaseStats.confirmed}</div>
              <div className="text-sm text-neutral-300">Spuntati come acquistati</div>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-cyan-200" />
              <input
                value={purchaseSearch}
                onChange={(event) => setPurchaseSearch(event.target.value)}
                placeholder="Cerca articolo..."
                className="w-full rounded-lg border border-neutral-600/70 bg-neutral-900/20 px-11 py-3 text-base text-white outline-none placeholder:text-neutral-400 focus:border-cyan-300/60"
              />
            </label>

            <select
              value={purchaseDepartmentFilter}
              onChange={(event) => setPurchaseDepartmentFilter(event.target.value)}
              className="w-full rounded-lg border border-neutral-600/70 bg-neutral-900/20 px-4 py-3 text-base font-semibold text-white outline-none focus:border-cyan-300/60"
            >
              <option value="all">Tutti i reparti</option>
              {purchaseDepartments.map((department) => (
                <option key={department} value={department}>
                  {department}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPurchaseCategoryFilter("all")}
                className={`rounded-full border px-3 py-1.5 text-sm ${
                  purchaseCategoryFilter === "all"
                    ? "border-white/20 bg-white/15 text-white"
                    : "border-neutral-600 bg-neutral-900/30 text-neutral-200 hover:bg-neutral-800"
                }`}
              >
                Tutte
              </button>
              {REORDER_CATEGORY_ORDER.map((category) => {
                const style = REORDER_CATEGORY_STYLES[category];
                const active = purchaseCategoryFilter === category;

                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() =>
                      setPurchaseCategoryFilter(active ? "all" : category)
                    }
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${
                      active
                        ? "border-sky-400/40 bg-sky-500 text-white"
                        : "border-neutral-600 bg-neutral-900/30 text-neutral-200 hover:bg-neutral-800"
                    }`}
                  >
                    <span>{style.icon}</span>
                    {style.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2 sm:justify-end">
              <button
                type="button"
                onClick={() => setAllPurchaseCategories(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-neutral-600 bg-neutral-900/30 px-4 py-2 text-sm font-semibold text-neutral-100 hover:bg-neutral-800"
              >
                <ChevronDown size={15} />
                Espandi tutto
              </button>
              <button
                type="button"
                onClick={() => setAllPurchaseCategories(false)}
                className="inline-flex items-center gap-2 rounded-lg border border-neutral-600 bg-neutral-900/30 px-4 py-2 text-sm font-semibold text-neutral-100 hover:bg-neutral-800"
              >
                <ChevronDown className="rotate-180" size={15} />
                Comprimi tutto
              </button>
            </div>
          </div>
        </div>

        <div id="department-returns" className="mt-4 rounded-xl border border-emerald-500/15 bg-neutral-950/40 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-emerald-100/60">
                Rientri ricevuti oggi
              </div>
              <div className="mt-1 text-sm text-neutral-400">
                Risposte di oggi arrivate dai link reparto, anche quando contengono solo note.
              </div>
            </div>
            <button
              type="button"
              onClick={() => void refreshDeliveries()}
              className="inline-flex w-fit items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-100 hover:bg-emerald-500/20"
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              Aggiorna rientri
            </button>
          </div>

          {todaysDepartmentReturns.length > 0 ? (
            <div className="mt-3 grid gap-2 lg:grid-cols-2">
              {todaysDepartmentReturns.slice(0, 6).map((row) => (
                <div
                  key={row.id}
                  className="rounded-lg border border-emerald-500/10 bg-black/20 px-3 py-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-white">
                      {row.departmentName}
                    </div>
                    <div className="text-xs text-emerald-100/70">
                      {fmtDateTime(row.submittedAt)}
                    </div>
                  </div>
                  <div className="mt-1 text-sm text-neutral-300">{row.summary}</div>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs text-neutral-500">
                    <span>{row.staffName || "Persona non indicata"}</span>
                    <span>{row.itemCount} articoli</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-3 rounded-lg border border-dashed border-emerald-500/20 bg-black/20 p-4 text-sm text-emerald-50/70">
              Nessun rientro ricevuto. Manda un link reparto e premi Aggiorna quando rientra la risposta.
            </div>
          )}
        </div>

        {purchaseRows.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-emerald-500/20 bg-neutral-950/40 p-4 text-sm text-emerald-50/70">
            {todaysDepartmentReturns.length > 0
              ? "Risposte ricevute oggi, ma nessun articolo compilato. Controlla i rientri sopra oppure chiedi al reparto di indicare articolo e quantità."
              : "Nessun articolo rientrato oggi dai reparti. Quando qualcuno compila il modulo con articoli e quantità, comparirà qui."}
          </div>
        ) : null}

        <div className="space-y-4 p-5">
          {purchaseGroups
            .filter((group) => purchaseCategoryFilter === "all" || group.category === purchaseCategoryFilter)
            .map((group) => {
              const style = REORDER_CATEGORY_STYLES[group.category] || {
                label: group.category,
                icon: "📦",
                dot: "bg-slate-300",
                bg: "bg-slate-500/10",
                border: "border-slate-500/25",
                text: "text-slate-100",
              };
              const departments = Array.from(
                new Set(group.rows.flatMap((item) => item.departments)),
              );

              return (
                <div
                  key={group.category}
                  className="overflow-hidden rounded-xl border border-neutral-600/70 bg-neutral-900/25"
                >
                  <button
                    type="button"
                    onClick={() => togglePurchaseCategory(group.category)}
                    className="flex w-full items-center justify-between gap-3 bg-neutral-900/40 px-4 py-3 text-left"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="text-xl">{style.icon}</span>
                      <div className="min-w-0">
                        <div className="text-base font-bold text-white">{style.label}</div>
                        {departments.length ? (
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {departments.slice(0, 4).map((department) => (
                              <span
                                key={department}
                                className="rounded-full border border-neutral-600 bg-neutral-950/30 px-2 py-0.5 text-xs text-neutral-300"
                              >
                                {department}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="text-sm font-semibold text-white">{group.rows.length} voci</span>
                      <ChevronDown
                        className={`h-4 w-4 text-neutral-400 transition ${
                          purchaseOpenCategories[group.category] ?? true ? "rotate-180" : ""
                        }`}
                      />
                    </div>
                  </button>

                  {purchaseOpenCategories[group.category] ?? true ? (
                    <div>
                      <div className="hidden grid-cols-[44px_1.1fr_0.55fr_1fr_1.1fr_96px] border-y border-neutral-700/60 bg-neutral-950/20 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-neutral-400 lg:grid">
                        <div>✓</div>
                        <div>Articolo</div>
                        <div>Quantità</div>
                        <div>Richiesto da</div>
                        <div>Note</div>
                        <div />
                      </div>
                      <div className="divide-y divide-neutral-700/60">
                        {group.rows.length ? (
                          group.rows.map((item) => {
                            const done = !!purchaseChecked[item.id];

                            return (
                              <div
                                key={item.id}
                                className={`grid gap-3 px-4 py-3 text-sm lg:grid-cols-[44px_1.1fr_0.55fr_1fr_1.1fr_96px] lg:items-center lg:gap-3 ${
                                  done ? "bg-emerald-500/5 text-neutral-500" : ""
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => togglePurchaseChecked(item.id)}
                                  className={`flex h-7 w-7 items-center justify-center rounded-md border ${
                                    done
                                      ? "border-emerald-500 bg-emerald-500 text-white"
                                      : "border-neutral-600 bg-neutral-900/40 text-transparent hover:border-emerald-300"
                                  }`}
                                  title="Segna acquistato"
                                >
                                  <CheckCircle2 size={15} />
                                </button>
                                <div className="min-w-0">
                                  <div className="text-[11px] uppercase tracking-wide text-neutral-500 lg:hidden">
                                    Articolo
                                  </div>
                                  <div className={`font-bold ${done ? "line-through" : "text-white"}`}>
                                    {item.article}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] uppercase tracking-wide text-neutral-500 lg:hidden">
                                    Quantità
                                  </div>
                                  <div className={`font-bold ${done ? "line-through" : "text-white"}`}>
                                    {item.qty || "Da definire"}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] uppercase tracking-wide text-neutral-500 lg:hidden">
                                    Richiesto da
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {item.departments.map((department) => (
                                      <span
                                        key={department}
                                        className="rounded-full border border-neutral-600 bg-neutral-950/30 px-2 py-0.5 text-xs text-neutral-300"
                                      >
                                        {department}
                                      </span>
                                    ))}
                                  </div>
                                  <div className="mt-1 text-xs text-neutral-500">
                                    {item.requests
                                      .slice(0, 3)
                                      .map((request) => `${request.departmentName}: ${request.qty || "q.tà non indicata"}`)
                                      .join(" · ")}
                                  </div>
                                </div>
                                <input
                                  value={purchaseNotes[item.id] || ""}
                                  onChange={(event) =>
                                    setPurchaseNotes((current) => ({
                                      ...current,
                                      [item.id]: event.target.value,
                                    }))
                                  }
                                  onBlur={() =>
                                    void savePurchaseChecklistItem(
                                      item.id,
                                      !!purchaseChecked[item.id],
                                      purchaseNotes[item.id] || "",
                                    )
                                  }
                                  placeholder="Nota"
                                  className="w-full rounded-lg border border-neutral-600/70 bg-neutral-900/30 px-3 py-2 text-sm text-white outline-none placeholder:text-neutral-500 focus:border-cyan-300/60"
                                />
                                <button
                                  type="button"
                                  onClick={() => addPurchaseItemToDraft(item)}
                                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-400/25 bg-cyan-500/10 px-2 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/20"
                                >
                                  <Plus size={13} />
                                  Aggiungi
                                </button>
                              </div>
                            );
                          })
                        ) : (
                          <div className="px-4 py-5 text-sm text-neutral-400">
                            Nessun articolo in questa categoria.
                          </div>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
        </div>
      </section>

      <div className="flex flex-wrap overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900">
        {[
          { key: "draft" as const, label: "Aggiunte manuali", badge: `${manualDraftCount} reparti` },
          { key: "suggested" as const, label: "Da listini", badge: `${reorderCandidates.length} proposti` },
          { key: "history" as const, label: "Storico", badge: `${filteredDeliveries.length}` },
        ].map((tab) => {
          const active = activeTab === tab.key;

          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex min-h-12 items-center gap-2 border-r border-neutral-800 px-4 text-sm transition ${
                active
                  ? "bg-neutral-800 text-white"
                  : "text-neutral-400 hover:bg-neutral-800/50 hover:text-neutral-100"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] ${
                  active ? "bg-white/15 text-white" : "bg-neutral-950 text-neutral-400"
                }`}
              >
                {tab.badge}
              </span>
            </button>
          );
        })}
      </div>

      {activeTab === "suggested" ? (
      <section className="rounded-2xl border border-neutral-800 bg-neutral-900 p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Sparkles className="h-4 w-4 text-cyan-300" />
              Da menu e listini
            </div>
            <p className="mt-1 max-w-3xl text-sm text-neutral-400">
              Articoli riconosciuti dalle carte salvate. Confermali prima di usarli nei reparti.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex rounded-full border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-xs text-neutral-200">
              {reorderCandidates.length} proposti
            </span>
            <span className="inline-flex rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-100">
              {confirmedCandidateCount} confermati
            </span>
          </div>
        </div>

        {candidateGroups.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-neutral-700 bg-neutral-950/50 p-4 text-sm text-neutral-400">
            Nessun articolo sicuro dai listini. Quando salvi una carta con articoli chiari, comparirà qui.
          </div>
        ) : (
          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            {candidateGroups.map((group) => (
              <div
                key={group.label}
                className="rounded-xl border border-neutral-800 bg-black/20 p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="text-sm font-semibold text-white">{group.label}</div>
                  <div className="rounded-full bg-neutral-950 px-2.5 py-1 text-xs text-neutral-300 ring-1 ring-neutral-700">
                    {group.items.length}
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  {group.items.map((candidate) => {
                    const targets = departmentTargetsForCandidate(candidate);
                    const selectedTarget =
                      candidateTarget[candidate.id] || targets[0]?.id || "";

                    return (
                      <div
                        key={candidate.id}
                        className="rounded-lg border border-neutral-800 bg-neutral-950/60 p-3"
                      >
                        <div className="grid gap-3 xl:grid-cols-[1.2fr_0.7fr_0.8fr_auto] xl:items-end">
                          <label className="block">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
                              Articolo
                            </span>
                            <div className="mt-1 rounded-lg border border-neutral-800 bg-black/20 px-3 py-2 text-sm font-semibold text-white">
                              {candidate.item_label}
                            </div>
                            <div className="mt-1 text-xs text-neutral-500">
                              {candidate.item_source || candidate.source_file_name || "Da listino"}
                            </div>
                          </label>

                          <label className="block">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
                              Quantità
                            </span>
                            <input
                              value={candidateQty[candidate.id] || ""}
                              onChange={(event) =>
                                setCandidateQty((current) => ({
                                  ...current,
                                  [candidate.id]: event.target.value,
                                }))
                              }
                              placeholder="Es. 2 kg, 6 bott."
                              className="mt-1 w-full rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white outline-none placeholder:text-neutral-500"
                            />
                          </label>

                          <label className="block">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
                              Reparto
                            </span>
                            <select
                              value={selectedTarget}
                              onChange={(event) =>
                                setCandidateTarget((current) => ({
                                  ...current,
                                  [candidate.id]: event.target.value,
                                }))
                              }
                              className="mt-1 w-full rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white outline-none"
                            >
                              {targets.length ? (
                                targets.map((dept) => (
                                  <option key={dept.id} value={dept.id}>
                                    {dept.name}
                                  </option>
                                ))
                              ) : (
                                <option value="">Da assegnare</option>
                              )}
                            </select>
                          </label>

                          <div className="flex flex-wrap justify-start gap-2 xl:justify-end">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs ${candidateStatusClass(
                                candidate.status,
                              )}`}
                            >
                              {candidateStatusLabel(candidate.status)}
                            </span>
                            {targets.length ? (
                              <button
                                type="button"
                                onClick={() => addCandidateToDraft(candidate)}
                                className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/25 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-100 hover:bg-cyan-500/20"
                              >
                                <Plus size={13} />
                                Aggiungi
                              </button>
                            ) : null}
                            {safeStr(candidate.status) !== "confirmed" ? (
                              <button
                                type="button"
                                onClick={() => void updateCandidateStatus(candidate.id, "confirmed")}
                                className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-100 hover:bg-emerald-500/20"
                              >
                                Conferma
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => void updateCandidateStatus(candidate.id, "ignored")}
                              className="rounded-full border border-neutral-700 bg-neutral-900 px-2.5 py-1 text-xs text-neutral-300 hover:bg-neutral-800"
                            >
                              Ignora
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      ) : null}

      {activeTab === "history" ? (
      <section className="rounded-2xl border border-neutral-800 bg-neutral-900 p-4">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <div className="text-sm font-semibold text-white">Filtri e storico</div>
              <div className="mt-1 text-xs text-neutral-400">
                Cerca nello storico dei riordini per reparto, data o contenuto.
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => applyQuickRange(1)}
                className="rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-xs text-neutral-200 hover:bg-neutral-800"
              >
                Oggi
              </button>
              <button
                type="button"
                onClick={() => applyQuickRange(7)}
                className="rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-xs text-neutral-200 hover:bg-neutral-800"
              >
                Ultimi 7 giorni
              </button>
              <button
                type="button"
                onClick={() => applyQuickRange(30)}
                className="rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-xs text-neutral-200 hover:bg-neutral-800"
              >
                Ultimi 30 giorni
              </button>
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-2 rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-xs text-neutral-200 hover:bg-neutral-800"
              >
                <X size={14} />
                Pulisci filtri
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1.1fr_1fr_0.7fr_0.7fr]">
            <label className="block">
              <div className="mb-2 text-xs uppercase tracking-wide text-neutral-500">
                Reparto
              </div>
              <select
                value={selectedDepartmentId}
                onChange={(e) => setSelectedDepartmentId(e.target.value)}
                className="w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white outline-none"
              >
                <option value="all">Tutti i reparti</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-wide text-neutral-500">
                <Search size={14} />
                Cerca
              </div>
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Reparto, persona, nota, articolo..."
                className="w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white outline-none placeholder:text-neutral-500"
              />
            </label>

            <label className="block">
              <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-wide text-neutral-500">
                <Package2 size={14} />
                Articolo
              </div>
              <input
                type="text"
                value={articleText}
                onChange={(e) => setArticleText(e.target.value)}
                placeholder="Mozzarella, birra, olio..."
                className="w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white outline-none placeholder:text-neutral-500"
              />
            </label>

            <label className="block">
              <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-wide text-neutral-500">
                <CalendarRange size={14} />
                Dal
              </div>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white outline-none"
              />
            </label>

            <label className="block">
              <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-wide text-neutral-500">
                <CalendarRange size={14} />
                Al
              </div>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white outline-none"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-400">
            <div>
              Risultati trovati:{" "}
              <span className="font-semibold text-white">{filteredDeliveries.length}</span>
            </div>
            <div>
              Filtri attivi:{" "}
              <span className="font-semibold text-white">{activeFilterCount}</span>
            </div>
            {safeStr(articleText) && (
              <div>
                Articolo: <span className="font-semibold text-white">{safeStr(articleText)}</span>
              </div>
            )}
            {(dateFrom || dateTo) && (
              <div>
                Periodo:{" "}
                <span className="font-semibold text-white">
                  {dateFrom ? fmtDateOnly(dateFrom) : "inizio libero"} -{" "}
                  {dateTo ? fmtDateOnly(dateTo) : "fine libera"}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>
      ) : null}

      {activeTab === "history" ? (
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-white">Storico riordini</h2>
          <p className="mt-1 text-sm text-neutral-400">
            Qui vedi il ritorno reale dei reparti inviato dai link operativi, con ricerca e filtro
            periodo.
          </p>
        </div>

        {filteredDeliveries.length === 0 ? (
          <div className="rounded-xl border border-neutral-800 bg-neutral-900 p-4 text-sm text-neutral-300">
            Nessun riordino trovato con i filtri attuali.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredDeliveries.map((row) => {
              const reply = normalizeReply(row.meta);
              const audience = deliveryAudience(row.meta, row.department_name);
              const referenceDate = firstUsefulDate(row, reply);

              return (
                <div
                  key={row.id}
                  className="rounded-2xl border border-neutral-800 bg-neutral-900 p-5"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-neutral-500">
                        <Building2 size={14} />
                        Reparto
                      </div>
                      <div className="mt-2 text-lg font-semibold text-white">{audience}</div>
                      <div className="mt-2 text-xs text-neutral-500">
                        Riferimento storico: {fmtDateTime(referenceDate)}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openTelegramHistoryShare(row)}
                        className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-sm text-sky-100 hover:bg-sky-500/20"
                        title="Apri share Telegram del riordino reparto"
                      >
                        <SendHorizonal size={14} />
                        Telegram
                      </button>

                      <div
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${statusClasses(row.status)}`}
                      >
                        <CheckCircle2 size={14} />
                        {statusLabel(row.status)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-xl border border-neutral-800 bg-black/20 p-4">
                      <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-neutral-500">
                        <User size={14} />
                        Persona
                      </div>
                      <div className="mt-2 text-sm font-medium text-white">
                        {row.staff_name || reply?.sender_name || "—"}
                      </div>
                    </div>

                    <div className="rounded-xl border border-neutral-800 bg-black/20 p-4">
                      <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-neutral-500">
                        <Phone size={14} />
                        Contatto
                      </div>
                      <div className="mt-2 text-sm font-medium text-white">
                        {row.phone || "—"}
                      </div>
                    </div>

                    <div className="rounded-xl border border-neutral-800 bg-black/20 p-4">
                      <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-neutral-500">
                        <Clock3 size={14} />
                        Inviato
                      </div>
                      <div className="mt-2 text-sm font-medium text-white">
                        {fmtDateTime(row.sent_at)}
                      </div>
                    </div>

                    <div className="rounded-xl border border-neutral-800 bg-black/20 p-4">
                      <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-neutral-500">
                        <Clock3 size={14} />
                        Aperto
                      </div>
                      <div className="mt-2 text-sm font-medium text-white">
                        {fmtDateTime(row.opened_at)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded-xl border border-neutral-800 bg-black/20 p-4">
                      <div className="text-xs uppercase tracking-wide text-neutral-500">
                        Ultimo invio reparto
                      </div>
                      <div className="mt-2 text-sm font-medium text-white">
                        {fmtDateTime(reply?.submitted_at ?? null)}
                      </div>
                    </div>

                    <div className="rounded-xl border border-neutral-800 bg-black/20 p-4">
                      <div className="text-xs uppercase tracking-wide text-neutral-500">
                        Riassunto veloce
                      </div>
                      <div className="mt-2 text-sm text-white">{reply?.summary || "—"}</div>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[1.2fr_1fr]">
                    <div className="rounded-xl border border-neutral-800 bg-black/20 p-4">
                      <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-neutral-500">
                        <AlertTriangle size={14} />
                        Note reparto
                      </div>
                      <div className="mt-2 whitespace-pre-wrap text-sm leading-6 text-neutral-200">
                        {reply?.notes || "—"}
                      </div>
                    </div>

                    <div className="rounded-xl border border-neutral-800 bg-black/20 p-4">
                      <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-neutral-500">
                        <Package2 size={14} />
                        Articoli richiesti
                      </div>

                      {Array.isArray(reply?.items) && reply.items.length > 0 ? (
                        <div className="mt-3 space-y-2">
                          {reply.items.map((item, index) => (
                            <div
                              key={`${row.id}-${index}-${safeStr(item.label)}-${safeStr(item.qty)}`}
                              className="flex items-start justify-between gap-3 rounded-lg border border-neutral-800 bg-neutral-950/60 px-3 py-2"
                            >
                              <div className="min-w-0 text-sm text-white">
                                {safeStr(item.label) || "Articolo"}
                              </div>
                              <div className="shrink-0 text-sm text-neutral-400">
                                {safeStr(item.qty) || "—"}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="mt-2 text-sm text-neutral-400">
                          Nessun articolo indicato.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      ) : null}

      {activeTab === "draft" ? (
      <section className="space-y-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">Aggiunte manuali del proprietario</h2>
            <p className="mt-1 text-sm text-neutral-400">
              Aggiungi solo quello che manca al riordino di oggi, con articolo e quantità.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="inline-flex items-center rounded-full border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-xs text-neutral-300">
              Reparti con aggiunte:{" "}
              <span className="ml-2 font-semibold text-white">{manualDraftCount}</span>
            </div>
            <button
              type="button"
              onClick={openTelegramDraftShare}
              className="inline-flex items-center gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-sm text-sky-100 hover:bg-sky-500/20"
            >
              <SendHorizonal size={14} />
              Telegram aggiunte
            </button>
            <button
              type="button"
              onClick={openWhatsapp}
              className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-3 py-2 text-sm hover:bg-green-500"
            >
              <Send size={14} />
              WhatsApp aggiunte
            </button>
          </div>
        </div>

        {departments.length === 0 ? (
          <div className="rounded-xl border border-neutral-800 bg-neutral-900 p-4 text-sm text-neutral-300">
            Nessun reparto configurato. Aggiungi prima i reparti nella sezione staff.
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {departments.map((dept) => {
              const rows = draft[dept.id] || [];
              const filledCount = rows.filter((row) => safeStr(row.label)).length;

              return (
                <div
                  key={dept.id}
                  className="rounded-xl border border-neutral-800 bg-neutral-900 p-4"
                >
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div className="font-semibold">{dept.name}</div>
                    <span className="rounded-full bg-neutral-950 px-2.5 py-1 text-xs text-neutral-300 ring-1 ring-neutral-700">
                      {filledCount} articoli
                    </span>
                  </div>

                  <div className="overflow-hidden rounded-lg border border-neutral-800">
                    <div className="grid grid-cols-[1fr_0.75fr_44px] bg-neutral-950 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
                      <div>Articolo</div>
                      <div>Quantità</div>
                      <div />
                    </div>
                    <div className="divide-y divide-neutral-800">
                      {rows.length ? (
                        rows.map((row, index) => (
                          <div
                            key={row.id}
                            className="grid grid-cols-[1fr_0.75fr_44px] gap-2 p-2"
                          >
                            <input
                              value={row.label}
                              onChange={(event) =>
                                updateDraftRow(dept.id, index, "label", event.target.value)
                              }
                              className="min-w-0 rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-2 text-sm text-white outline-none placeholder:text-neutral-500"
                              placeholder="Mozzarella"
                            />
                            <input
                              value={row.qty}
                              onChange={(event) =>
                                updateDraftRow(dept.id, index, "qty", event.target.value)
                              }
                              className="min-w-0 rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-2 text-sm text-white outline-none placeholder:text-neutral-500"
                              placeholder="2 kg"
                            />
                            <button
                              type="button"
                              onClick={() => removeDraftRow(dept.id, index)}
                              className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-700 bg-neutral-900 text-neutral-300 hover:bg-neutral-800"
                              title="Rimuovi riga"
                            >
                              <X size={15} />
                            </button>
                          </div>
                        ))
                      ) : (
                        <div className="px-3 py-4 text-sm text-neutral-500">
                          Nessun articolo inserito.
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => addDraftRow(dept.id)}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-3 py-2 text-sm text-cyan-100 hover:bg-cyan-500/20"
                  >
                    <Plus size={15} />
                    Aggiungi articolo
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
      ) : null}

      <section className="rounded-2xl border border-neutral-800 bg-neutral-900 p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Sparkles className="h-4 w-4 text-cyan-300" />
              Assistente WePAX + Docs AI
            </div>
            <div className="mt-1 max-w-3xl text-sm text-neutral-400">
              Da qui puoi farti aiutare a leggere lo storico, capire cosa comprare prima,
              controllare articoli richiesti da più reparti e aprire la procedura operativa giusta.
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                openDocs(
                  "Procedura operativa riordino reparti, foglio acquisti, storico e controllo articoli",
                )
              }
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 hover:bg-neutral-800"
            >
              <BookOpen size={14} />
              Apri procedura
            </button>

            <button
              type="button"
              onClick={() => openAssistant(reorderNoraPrompt)}
              className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-sm text-cyan-100 hover:bg-cyan-500/20"
            >
              <MessageCircle size={14} />
              Chiedi all’assistente
            </button>

            <button
              type="button"
              onClick={() => askAssistant(reorderNoraPrompt)}
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 hover:bg-neutral-800"
            >
              <ShoppingCart size={14} />
              Priorità acquisti
            </button>

            <button
              type="button"
              onClick={() =>
                askAssistant(
                  "Dimmi come controllare se ci sono articoli chiesti da più reparti e come leggerli velocemente nello storico riordini.",
                )
              }
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 hover:bg-neutral-800"
            >
              <Package2 size={14} />
              Articoli ripetuti
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
