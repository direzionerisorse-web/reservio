"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useRestaurantStore } from "@/lib/store";
import { supabase } from "@/lib/supabaseClient";
import {
  Phone,
  Mail,
  MessageCircle,
  Search,
  RefreshCw,
  Users,
  Copy,
  Tag,
  Plus,
  X,
  Download,
  Send,
  ShieldCheck,
  CalendarDays,
  Moon,
  Sun,
  Check,
  AlertCircle,
  Clock,
  Zap,
} from "lucide-react";

type CustomerRow = {
  id: string;
  restaurant_id: string;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  birthday?: string | null;
  birth_date?: string | null;
  gender?: string | null;
  surname?: string | null;
  full_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  tags?: string[] | null;
  notes?: string | null;
  marketing_consent?: boolean | null;
  marketing_consent_at?: string | null;
  marketing_consent_source?: string | null;
  meta?: any;
  created_at?: string | null;
  updated_at?: string | null;
};

type ReservationRow = {
  id: string;
  date: string | null;
  time: string | null;
  pax: number | null;
  status: string | null;
  area: string | null;
  table_number: number | null;
  created_at: string | null;
};

type RestaurantAreaRow = { id: string; name: string | null };

type Toast = {
  id: string;
  type: "success" | "error" | "info";
  message: string;
};

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

const normalizePhoneDigits = (p?: string | null) => {
  if (!p) return "";
  return String(p).replace(/[^\d+]/g, "");
};

const toWhatsAppPhone = (p?: string | null) => {
  const digits = normalizePhoneDigits(p).replace(/\+/g, "");
  if (!digits) return "";
  if (digits.startsWith("39")) return digits;
  if (digits.length >= 9 && digits.length <= 12) return `39${digits}`;
  return digits;
};

const firstLetterOf = (name: string) => {
  const s = (name || "").trim();
  if (!s) return "#";
  const c = s[0].toUpperCase();
  return /[A-Z]/.test(c) ? c : "#";
};

const formatDateIT = (dateStr?: string | null) => {
  if (!dateStr) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split("-");
    return `${d}/${m}/${y}`;
  }
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

const formatTimeIT = (timeStr?: string | null) => {
  if (!timeStr) return "—";
  const m = timeStr.match(/^(\d{1,2}):(\d{2})/);
  if (m) return `${m[1].padStart(2, "0")}:${m[2]}`;
  const d = new Date(timeStr);
  if (Number.isNaN(d.getTime())) return timeStr;
  return d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
};

const formatCreatedIT = (iso?: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const statusBadge = (status?: string | null) => {
  const s = (status || "").toLowerCase();
  if (s.includes("confirm"))
    return "border-emerald-500/50 bg-emerald-500/10 text-emerald-100";
  if (s.includes("pending"))
    return "border-amber-500/50 bg-amber-500/10 text-amber-100";
  if (s.includes("cancel"))
    return "border-red-500/50 bg-red-500/10 text-red-100";
  if (s.includes("arriv"))
    return "border-blue-500/50 bg-blue-500/10 text-blue-100";
  return "border-slate-500/30 bg-slate-500/5 text-slate-200";
};

const isUuid = (v?: string | null) => {
  if (!v) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    v,
  );
};

const getCustomerName = (c?: CustomerRow | null) => {
  const n =
    (c?.name && String(c.name).trim()) ||
    (c?.full_name && String(c.full_name).trim()) ||
    "Cliente";
  return n;
};

const getBirthDateValue = (c?: CustomerRow | null) => {
  return (c as any)?.birth_date ?? (c as any)?.birthday ?? null;
};

const patchBirthDateKey = (c?: CustomerRow | null) => {
  if (!c) return "birth_date" as const;
  if (Object.prototype.hasOwnProperty.call(c as any, "birth_date"))
    return "birth_date" as const;
  if (Object.prototype.hasOwnProperty.call(c as any, "birthday"))
    return "birthday" as const;
  return "birth_date" as const;
};

const getTags = (c?: CustomerRow | null) => {
  if (!c) return [] as string[];
  const direct = (c as any)?.tags;
  if (Array.isArray(direct)) return direct.filter(Boolean);
  const metaTags = (c as any)?.meta?.tags;
  if (Array.isArray(metaTags)) return metaTags.filter(Boolean);
  return [] as string[];
};

const getInitials = (name: string) => {
  return (name || "?")
    .trim()
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
};

const getLoyaltyPoints = (c?: CustomerRow | null) => {
  if (!c) return 0;
  return (c as any)?.loyalty_points ?? 0;
};

function ModernCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-lg border border-slate-700/50 bg-slate-900/40 backdrop-blur-sm shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

function ModernButton({
  children,
  onClick,
  className = "",
  title,
  disabled,
  href,
  target,
  rel,
  type = "button",
  variant = "default",
}: {
  children: ReactNode;
  onClick?: (e: any) => void;
  className?: string;
  title?: string;
  disabled?: boolean;
  href?: string;
  target?: string;
  rel?: string;
  type?: "button" | "submit";
  variant?: "default" | "primary" | "success" | "accent" | "danger";
}) {
  const baseStyles =
    "inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-lg transition-colors duration-150";

  const variantStyles = {
    default:
      "border border-slate-600/60 bg-slate-700/30 hover:bg-slate-700/50 text-slate-100 disabled:opacity-50",
    primary:
      "border border-blue-600/60 bg-blue-600/20 hover:bg-blue-600/35 text-blue-100",
    success:
      "border border-emerald-600/60 bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-100",
    accent:
      "border border-amber-600/60 bg-amber-600/20 hover:bg-amber-600/35 text-amber-100",
    danger:
      "border border-red-600/60 bg-red-600/20 hover:bg-red-600/35 text-red-100",
  };

  if (href) {
    return (
      <a
        href={disabled ? undefined : href}
        target={target}
        rel={rel}
        onClick={(e) => {
          if (disabled) e.preventDefault();
          onClick?.(e);
        }}
        title={title}
        className={`${baseStyles} ${variantStyles[variant]} ${className}`}
      >
        {children}
      </a>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`${baseStyles} ${variantStyles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export default function AdminCustomersPage() {
  const searchParams = useSearchParams();
  const deepLinkedCustomerId = searchParams.get("customerId");
  const deepLinkSourceRaw = (searchParams.get("source") || "").trim().toLowerCase();
  const deepLinkSource =
    deepLinkSourceRaw === "event_inquiry" || deepLinkSourceRaw === "reservation"
      ? deepLinkSourceRaw
      : null;
  const didHandleDeepLinkRef = useRef(false);

  const restaurantId = useRestaurantStore(
    (s: any) =>
      s?.restaurantId || s?.restaurant_id || s?.selectedRestaurantId || null,
  );

  const [restaurantName, setRestaurantName] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [areas, setAreas] = useState<RestaurantAreaRow[]>([]);
  const [selectedLetter, setSelectedLetter] = useState<string>("ALL");
  const [query, setQuery] = useState<string>("");
  const [selectedId, setSelectedId] = useState<string>("");
  const [history, setHistory] = useState<ReservationRow[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [campSubject, setCampSubject] = useState("");
  const [campMessage, setCampMessage] = useState("");
  const [campOnlyConsented, setCampOnlyConsented] = useState(true);
  const [campTags, setCampTags] = useState<string[]>([]);
  const [campTagInput, setCampTagInput] = useState("");
  const [sendingCampaign, setSendingCampaign] = useState(false);
  const [darkMode, setDarkMode] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(50);
  const [filterMarketing, setFilterMarketing] = useState<"all" | "yes" | "no">(
    "all",
  );
  const [editingIds, setEditingIds] = useState<Set<string>>(new Set());
  const [editValues, setEditValues] = useState<Record<string, any>>({});
  const [activeDeepLinkCustomerId, setActiveDeepLinkCustomerId] = useState<string>("");
  const [activeDeepLinkSource, setActiveDeepLinkSource] = useState<
    "event_inquiry" | "reservation" | ""
  >("");

  // --------------------------------------------------------
  // Toast helper
  // --------------------------------------------------------
  type ToastLevel = "success" | "error" | "info" | "warning";

  const addToast = useCallback((level: ToastLevel, message: string) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    setToasts((prev) => [
      ...prev,
      {
        id,
        type: level === "warning" ? "info" : (level as any),
        message,
      } as any as Toast,
    ]);

    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t: any) => t?.id !== id));
    }, 4500);

    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("reservio:notify", { detail: { level, message } }),
      );
    }
  }, []);

  const areaNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of areas) if (a?.id) m.set(a.id, a.name || a.id);
    return m;
  }, [areas]);

  const getAreaLabel = (val?: string | null) => {
    if (!val) return "—";
    if (isUuid(val)) return areaNameById.get(val) || "—";
    return val;
  };

  const loadAll = async () => {
    if (!restaurantId) {
      setErrorMsg(
        "Nessun locale selezionato. Riapri l'admin o seleziona un ristorante.",
      );
      return;
    }
    setLoading(true);
    setErrorMsg("");

    try {
      const [{ data: r1 }, { data: a1 }, { data: c1, error: ce }] =
        await Promise.all([
          supabase
            .from("restaurants")
            .select("name")
            .eq("id", restaurantId)
            .maybeSingle(),
          supabase
            .from("restaurant_areas")
            .select("id,name")
            .eq("restaurant_id", restaurantId)
            .order("name", { ascending: true }),
          supabase
            .from("customers")
            .select("*")
            .eq("restaurant_id", restaurantId)
            .order("name", { ascending: true })
            .limit(5000),
        ]);

      if (r1?.name) setRestaurantName(r1.name);
      setAreas(Array.isArray(a1) ? (a1 as any) : []);

      if (ce) {
        console.error(ce);
        setErrorMsg("Errore nel caricamento clienti.");
        setCustomers([]);
      } else {
        const list = (c1 || []) as any as CustomerRow[];
        setCustomers(list);
        if (!selectedId && list.length) setSelectedId(list[0].id);
      }
    } catch (e: any) {
      console.error(e);
      setErrorMsg("Errore inatteso.");
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId]);

  useEffect(() => {
    didHandleDeepLinkRef.current = false;
    setActiveDeepLinkCustomerId("");
    setActiveDeepLinkSource("");
  }, [deepLinkedCustomerId, deepLinkSource, restaurantId]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedId) || null,
    [customers, selectedId],
  );

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    for (const c of customers) set.add(firstLetterOf(getCustomerName(c)));
    return set;
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers.filter((c) => {
      const name = getCustomerName(c);
      const fl = firstLetterOf(name);
      if (selectedLetter !== "ALL" && fl !== selectedLetter) return false;

      if (filterMarketing === "yes" && !c.marketing_consent) return false;
      if (filterMarketing === "no" && c.marketing_consent) return false;

      if (!q) return true;

      const tags = getTags(c).join(" ").toLowerCase();
      return (
        name.toLowerCase().includes(q) ||
        (c.phone || "").toLowerCase().includes(q) ||
        (c.email || "").toLowerCase().includes(q) ||
        tags.includes(q)
      );
    });
  }, [customers, query, selectedLetter, filterMarketing]);

  const paginatedCustomers = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredCustomers.slice(start, start + pageSize);
  }, [filteredCustomers, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredCustomers.length / pageSize);

  useEffect(() => {
    if (!deepLinkedCustomerId || didHandleDeepLinkRef.current) return;
    if (!isUuid(deepLinkedCustomerId)) {
      didHandleDeepLinkRef.current = true;
      addToast("error", "Link cliente non valido");
      return;
    }
    if (loading) return;
    if (!customers.length) return;

    const found = customers.find((c) => c.id === deepLinkedCustomerId);
    didHandleDeepLinkRef.current = true;

    if (!found) {
      addToast(
        "error",
        "Cliente non trovato in questo locale o non più disponibile",
      );
      return;
    }

    setQuery("");
    setSelectedLetter("ALL");
    setFilterMarketing("all");
    setCurrentPage(1);
    setSelectedId(found.id);
    setActiveDeepLinkCustomerId(found.id);
    setActiveDeepLinkSource(deepLinkSource || "");

    addToast(
      "info",
      deepLinkSource === "event_inquiry"
        ? "Scheda cliente aperta da richiesta evento"
        : deepLinkSource === "reservation"
          ? "Scheda cliente aperta da prenotazione"
          : "Scheda cliente aperta dal collegamento",
    );
  }, [customers, deepLinkedCustomerId, deepLinkSource, loading, addToast]);

  useEffect(() => {
    if (!selectedId && paginatedCustomers.length)
      setSelectedId(paginatedCustomers[0].id);
    if (selectedId && !paginatedCustomers.some((c) => c.id === selectedId)) {
      if (paginatedCustomers.length) setSelectedId(paginatedCustomers[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paginatedCustomers.length, selectedLetter, query]);

  useEffect(() => {
    if (!restaurantId) return;

    const subscription = supabase
      .channel(`customers:${restaurantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "customers",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => {
          loadAll();
        },
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId]);

  const loadHistory = async (customerId: string) => {
    if (!restaurantId || !customerId) return;
    setLoadingHistory(true);
    try {
      const { data, error } = await supabase
        .from("reservations")
        .select("id,date,time,pax,status,area,table_number,created_at")
        .eq("restaurant_id", restaurantId)
        .eq("customer_id", customerId)
        .order("created_at", { ascending: false })
        .limit(300);

      if (error) {
        console.error(error);
        setHistory([]);
        return;
      }
      setHistory((data || []) as any);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (selectedId) loadHistory(selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const patchCustomer = async (id: string, patch: Record<string, any>) => {
    if (!restaurantId) return;
    const { error } = await supabase
      .from("customers")
      .update(patch)
      .eq("id", id)
      .eq("restaurant_id", restaurantId);
    if (error) {
      console.error(error);
      addToast("error", "Errore salvataggio cliente");
      return;
    }
    setCustomers((prev) =>
      prev.map((c) => (c.id === id ? ({ ...c, ...patch } as any) : c)),
    );
    addToast("success", "Cliente aggiornato");
  };

  const startEditField = (id: string, field: string, value: any) => {
    setEditingIds((prev) => new Set([...prev, id]));
    setEditValues((prev) => ({ ...prev, [`${id}_${field}`]: value }));
  };

  const saveEditField = async (id: string, field: string) => {
    const value = editValues[`${id}_${field}`];
    await patchCustomer(id, { [field]: value });
    setEditingIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    addToast("success", "Salvato");
  };

  const cancelEdit = (id: string) => {
    setEditingIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const setCustomerTags = async (id: string, nextTags: string[]) => {
    const c = customers.find((x) => x.id === id);
    if (!c) return;

    const hasTagsColumn = Object.prototype.hasOwnProperty.call(
      c as any,
      "tags",
    );
    if (hasTagsColumn) {
      await patchCustomer(id, { tags: nextTags } as any);
      return;
    }

    const meta =
      (c as any)?.meta && typeof (c as any).meta === "object"
        ? (c as any).meta
        : {};
    const nextMeta = { ...meta, tags: nextTags };
    await patchCustomer(id, { meta: nextMeta } as any);
  };

  const addTag = async (id: string, tag: string) => {
    const t = tag.trim();
    if (!t) return;
    const c = customers.find((x) => x.id === id);
    if (!c) return;
    const current = getTags(c);
    const next = Array.from(new Set([...(current || []), t]));
    await setCustomerTags(id, next);
  };

  const removeTag = async (id: string, tag: string) => {
    const c = customers.find((x) => x.id === id);
    if (!c) return;
    const current = getTags(c);
    const next = (current || []).filter((x) => x !== tag);
    await setCustomerTags(id, next);
  };

  const addCampTag = (tag: string) => {
    const t = (tag || "").trim();
    if (!t) return;
    setCampTags((prev) => Array.from(new Set([...(prev || []), t])));
  };

  const removeCampTag = (tag: string) => {
    setCampTags((prev) => (prev || []).filter((x) => x !== tag));
  };

  const sendCampaign = async () => {
    if (!restaurantId) return;
    const subject = campSubject.trim();
    const message = campMessage.trim();
    if (!subject || !message) {
      alert("Inserisci oggetto e messaggio.");
      return;
    }

    setSendingCampaign(true);
    try {
      const { data: ses } = await supabase.auth.getSession();
      const token = ses?.session?.access_token;
      if (!token) {
        alert("Sessione non valida. Rilogga.");
        return;
      }

      const r = await fetch("/api/admin/campaigns/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          restaurantId,
          subject,
          message,
          onlyConsented: campOnlyConsented,
          tags: campTags,
        }),
      });

      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        alert(j?.error || "Errore invio campagna");
        return;
      }
      alert(`Campagna inviata: ${j.sent} ok · ${j.failed} errori`);
      setCampaignOpen(false);
      setCampSubject("");
      setCampMessage("");
      setCampTags([]);
      setCampTagInput("");
      setCampOnlyConsented(true);
    } finally {
      setSendingCampaign(false);
    }
  };

  const exportCsv = async () => {
    if (!restaurantId) return;
    try {
      const { data: ses } = await supabase.auth.getSession();
      const token = ses?.session?.access_token;
      if (!token) {
        alert("Sessione non valida. Rilogga.");
        return;
      }

      const url = `/api/admin/customers/export?restaurantId=${encodeURIComponent(
        restaurantId,
      )}`;
      const r = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        alert(j?.error || "Export fallito");
        return;
      }
      const blob = await r.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `customers_${restaurantName || "export"}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
      addToast("success", "Export scaricato");
    } catch {
      addToast("error", "Export fallito");
    }
  };

  const selectedName = selectedCustomer
    ? getCustomerName(selectedCustomer)
    : "—";
  const selectedPhone = selectedCustomer?.phone
    ? normalizePhoneDigits(selectedCustomer.phone)
    : "";
  const selectedEmail = selectedCustomer?.email || "";
  const selectedBirth = getBirthDateValue(selectedCustomer);

  const hasMarketing = selectedCustomer
    ? Object.prototype.hasOwnProperty.call(
        selectedCustomer as any,
        "marketing_consent",
      )
    : false;

  const deepLinkBadgeLabel =
    activeDeepLinkSource === "event_inquiry"
      ? "Aperto da richiesta evento"
      : activeDeepLinkSource === "reservation"
        ? "Aperto da prenotazione"
        : "Aperto da collegamento";

  const isSelectedFromDeepLink =
    !!selectedCustomer &&
    !!activeDeepLinkCustomerId &&
    selectedCustomer.id === activeDeepLinkCustomerId;

  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${
        darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"
      }`}
    >
      {/* Toast Container */}
      <div className="fixed top-4 right-4 z-50 space-y-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`rounded-lg px-4 py-3 font-semibold flex items-center gap-2 ${
              t.type === "success"
                ? "bg-emerald-600/20 border border-emerald-600/60 text-emerald-100"
                : t.type === "error"
                  ? "bg-red-600/20 border border-red-600/60 text-red-100"
                  : "bg-blue-600/20 border border-blue-600/60 text-blue-100"
            }`}
          >
            {t.type === "success" && <Check className="w-4 h-4" />}
            {t.type === "error" && <AlertCircle className="w-4 h-4" />}
            {t.type === "info" && <Clock className="w-4 h-4" />}
            {t.message}
          </div>
        ))}
      </div>

      <header
        className={`border-b sticky top-0 z-40 transition-colors duration-300 ${
          darkMode
            ? "border-slate-700/50 bg-slate-900/60 backdrop-blur-sm"
            : "border-slate-300/50 bg-slate-100/60 backdrop-blur-sm"
        }`}
      >
        <div className="px-6 py-4 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div
                className={`h-10 w-10 rounded-lg border flex items-center justify-center transition-colors ${
                  darkMode
                    ? "bg-blue-600/30 border-blue-600/60"
                    : "bg-blue-600/20 border-blue-600/40"
                }`}
              >
                <Users
                  className={`w-5 h-5 ${
                    darkMode ? "text-blue-200" : "text-blue-700"
                  }`}
                />
              </div>
              <div>
                <div
                  className={`text-lg font-bold ${
                    darkMode ? "text-slate-100" : "text-slate-900"
                  }`}
                >
                  Rubrica Clienti
                  <span
                    className={`ml-2 text-xs font-semibold ${
                      darkMode ? "text-slate-400" : "text-slate-600"
                    }`}
                  >
                    {restaurantName ? `· ${restaurantName}` : ""}
                  </span>
                </div>
                <div
                  className={`text-xs mt-1 ${
                    darkMode ? "text-slate-400" : "text-slate-600"
                  }`}
                >
                  A–Z · Scheda · Storico · Campagne
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <ModernButton
                onClick={loadAll}
                title="Ricarica"
                variant="default"
              >
                <RefreshCw
                  className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
                />
                Refresh
              </ModernButton>
              <ModernButton
                onClick={exportCsv}
                title="Esporta CSV"
                variant="default"
              >
                <Download className="w-4 h-4" />
                Export
              </ModernButton>
              <ModernButton
                onClick={() => setCampaignOpen(true)}
                variant="accent"
                title="Invia campagna email"
              >
                <Send className="w-4 h-4" />
                Email
              </ModernButton>
              <button
                onClick={() => setDarkMode(!darkMode)}
                className={`p-2 rounded-lg border transition-colors ${
                  darkMode
                    ? "border-slate-700/60 bg-slate-800/30 hover:bg-slate-800/50 text-slate-300"
                    : "border-slate-400/60 bg-slate-200/30 hover:bg-slate-200/50 text-slate-700"
                }`}
                title={darkMode ? "Light mode" : "Dark mode"}
              >
                {darkMode ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-2 flex-1">
              <Search
                className={`w-4 h-4 flex-shrink-0 ${
                  darkMode ? "text-slate-400" : "text-slate-600"
                }`}
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cerca per nome, telefono, email, tag..."
                className={`flex-1 min-w-0 bg-transparent text-sm focus:outline-none placeholder:transition-colors ${
                  darkMode
                    ? "text-slate-100 placeholder:text-slate-500"
                    : "text-slate-900 placeholder:text-slate-500"
                }`}
              />
            </div>
            <div
              className={`text-xs font-semibold flex items-center gap-1 ${
                darkMode ? "text-slate-400" : "text-slate-600"
              }`}
            >
              <span className={darkMode ? "text-slate-200" : "text-slate-900"}>
                {filteredCustomers.length}
              </span>
              / {customers.length}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={filterMarketing}
              onChange={(e) => setFilterMarketing(e.target.value as any)}
              className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                darkMode
                  ? "bg-slate-800/50 border-slate-700/60 text-slate-100 focus:border-blue-600/60"
                  : "bg-slate-100 border-slate-400/60 text-slate-900 focus:border-blue-600/60"
              } focus:outline-none`}
            >
              <option value="all">Tutti</option>
              <option value="yes">✅ Con Consenso</option>
              <option value="no">❌ Senza Consenso</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => setSelectedLetter("ALL")}
              className={`px-3 py-1.5 text-sm font-semibold rounded transition-colors ${
                selectedLetter === "ALL"
                  ? "bg-blue-600/40 text-blue-100 border border-blue-600/60"
                  : "text-slate-400 hover:text-slate-100"
              }`}
            >
              Tutti
            </button>

            {LETTERS.map((L) => {
              const enabled = availableLetters.has(L);
              const active = selectedLetter === L;
              return (
                <button
                  key={L}
                  onClick={() => enabled && setSelectedLetter(L)}
                  disabled={!enabled}
                  className={`w-8 h-8 text-xs font-bold rounded transition-colors ${
                    active
                      ? "bg-amber-600/40 text-amber-100 border border-amber-600/60"
                      : enabled
                        ? "text-slate-400 hover:text-slate-100 hover:bg-slate-700/20"
                        : "text-slate-600 cursor-not-allowed"
                  }`}
                >
                  {L}
                </button>
              );
            })}
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-red-600/40 bg-red-600/10 px-4 py-2 text-sm text-red-100">
              {errorMsg}
            </div>
          )}
        </div>
      </header>

      <main className="px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <ModernCard>
              <div className="px-4 py-3 border-b border-slate-700/50 flex items-center justify-between">
                <div className="text-sm font-bold text-slate-100">
                  Contatti
                  <span className="ml-2 text-xs text-slate-400">
                    {selectedLetter === "ALL" ? "Tutti" : selectedLetter}
                  </span>
                </div>
              </div>
              <div className="max-h-[calc(100vh-280px)] overflow-auto">
                {filteredCustomers.length === 0 ? (
                  <div className="p-4 text-sm text-slate-400">
                    Nessun contatto trovato.
                  </div>
                ) : (
                  filteredCustomers.map((c) => {
                    const active = c.id === selectedId;
                    const name = getCustomerName(c);
                    const phoneDigits = normalizePhoneDigits(c.phone);

                    return (
                      <button
                        key={c.id}
                        onClick={() => setSelectedId(c.id)}
                        className={`w-full text-left px-4 py-3 border-b border-slate-700/30 transition-colors ${
                          active
                            ? "bg-slate-700/40 border-l-2 border-l-blue-500"
                            : "hover:bg-slate-800/30"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-slate-100 truncate">
                            {name}
                          </div>
                          <div className="mt-1 text-xs text-slate-400 flex items-center gap-2">
                            <span>📞 {phoneDigits || "—"}</span>
                            <span>•</span>
                            <span className="truncate">{c.email || "—"}</span>
                          </div>
                          {getTags(c).length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {getTags(c)
                                .slice(0, 2)
                                .map((t) => (
                                  <span
                                    key={t}
                                    className="text-[10px] px-2 py-0.5 rounded bg-slate-700/40 text-slate-300"
                                  >
                                    {t}
                                  </span>
                                ))}
                              {getTags(c).length > 2 && (
                                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-700/40 text-slate-400">
                                  +{getTags(c).length - 2}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {totalPages > 1 && (
                <div
                  className={`px-4 py-3 border-t flex items-center justify-between text-xs transition-colors ${
                    darkMode
                      ? "border-slate-700/50 text-slate-400"
                      : "border-slate-300/50 text-slate-600"
                  }`}
                >
                  <div>
                    Pagina {currentPage} di {totalPages}
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className={`px-2 py-1 rounded transition-colors disabled:opacity-50 ${
                        darkMode
                          ? "hover:bg-slate-700/40"
                          : "hover:bg-slate-300/40"
                      }`}
                    >
                      ← Prev
                    </button>
                    <button
                      onClick={() =>
                        setCurrentPage((p) => Math.min(totalPages, p + 1))
                      }
                      disabled={currentPage === totalPages}
                      className={`px-2 py-1 rounded transition-colors disabled:opacity-50 ${
                        darkMode
                          ? "hover:bg-slate-700/40"
                          : "hover:bg-slate-300/40"
                      }`}
                    >
                      Next →
                    </button>
                  </div>
                </div>
              )}
            </ModernCard>
          </div>

          <div className="lg:col-span-2">
            <ModernCard>
              <div
                className={`px-6 py-4 border-b transition-colors rounded-t-lg ${
                  darkMode
                    ? "border-slate-700/50 bg-slate-800/50"
                    : "border-slate-300/50 bg-slate-100/50"
                }`}
              >
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div
                    className={`text-xs uppercase tracking-widest font-semibold ${
                      darkMode ? "text-slate-400" : "text-slate-600"
                    }`}
                  >
                    Scheda Cliente
                  </div>
                  {selectedCustomer?.created_at ? (
                    <div
                      className={`text-xs font-semibold ${
                        darkMode ? "text-slate-400" : "text-slate-600"
                      }`}
                      title="Creato il"
                    >
                      Creato:{" "}
                      <span
                        className={
                          darkMode ? "text-slate-200" : "text-slate-900"
                        }
                      >
                        {formatCreatedIT(selectedCustomer.created_at)}
                      </span>
                    </div>
                  ) : null}

                                    {isSelectedFromDeepLink ? (
                    <div
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        darkMode
                          ? "border-amber-500/40 bg-amber-500/10 text-amber-100"
                          : "border-amber-600/40 bg-amber-100 text-amber-800"
                      }`}
                      title={deepLinkBadgeLabel}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      {deepLinkBadgeLabel}
                    </div>
                  ) : null}
                </div>

                <div className="mt-2 flex items-center justify-between gap-4 flex-wrap">
                  <div className="min-w-0 flex items-center gap-3">
                    <div
                      className={`h-12 w-12 rounded-lg flex items-center justify-center flex-shrink-0 text-lg font-bold ${
                        darkMode
                          ? "bg-blue-600/30 text-blue-100"
                          : "bg-blue-600/20 text-blue-700"
                      }`}
                    >
                      {getInitials(selectedName)}
                    </div>
                    <div className="min-w-0">
                      <div
                        className={`text-2xl font-bold truncate ${
                          darkMode ? "text-slate-100" : "text-slate-900"
                        }`}
                      >
                        {selectedName}
                      </div>
                      <div
                        className={`mt-1 text-xs font-semibold flex items-center gap-2 ${
                          darkMode ? "text-slate-400" : "text-slate-600"
                        }`}
                      >
                        <span>📞 {selectedPhone || "—"}</span>
                        <span>•</span>
                        <span className="truncate">
                          📧 {selectedEmail || "—"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                    <ModernButton
                      href={selectedPhone ? `tel:${selectedPhone}` : undefined}
                      disabled={!selectedPhone}
                      variant="success"
                      title="Chiama"
                    >
                      <Phone className="w-4 h-4" />
                      Chiama
                    </ModernButton>
                    <ModernButton
                      href={
                        selectedPhone
                          ? `https://wa.me/${toWhatsAppPhone(selectedPhone)}`
                          : undefined
                      }
                      target="_blank"
                      rel="noreferrer"
                      disabled={!selectedPhone}
                      variant="success"
                      title="WhatsApp"
                    >
                      <MessageCircle className="w-4 h-4" />
                      WhatsApp
                    </ModernButton>
                    <ModernButton
                      href={
                        selectedEmail ? `mailto:${selectedEmail}` : undefined
                      }
                      disabled={!selectedEmail}
                      variant="primary"
                      title="Email"
                    >
                      <Mail className="w-4 h-4" />
                      Email
                    </ModernButton>
                    <ModernButton
                      onClick={async () => {
                        if (!selectedCustomer) return;
                        try {
                          await navigator.clipboard.writeText(
                            `${selectedName}\n📞 ${selectedPhone}\n📧 ${selectedEmail}`.trim(),
                          );
                          addToast("success", "Copiato negli appunti");
                        } catch {
                          addToast("error", "Errore copia appunti");
                        }
                      }}
                      title="Copia"
                      variant="default"
                    >
                      <Copy className="w-4 h-4" />
                      Copia
                    </ModernButton>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs uppercase tracking-widest text-slate-400 font-semibold mb-2 block">
                      Nome
                    </label>
                    <input
                      value={selectedCustomer?.name || ""}
                      onChange={(e) =>
                        selectedCustomer &&
                        patchCustomer(selectedCustomer.id, {
                          name: e.target.value,
                        } as any)
                      }
                      className="w-full bg-slate-800/50 border border-slate-700/60 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-600/60 focus:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="text-xs uppercase tracking-widest text-slate-400 font-semibold mb-2 block">
                      Email
                    </label>
                    <div className="relative">
                      <input
                        value={selectedCustomer?.email || ""}
                        onChange={(e) =>
                          selectedCustomer &&
                          patchCustomer(selectedCustomer.id, {
                            email: e.target.value,
                          } as any)
                        }
                        className="w-full bg-slate-800/50 border border-slate-700/60 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-600/60 focus:bg-slate-800"
                      />
                      {selectedCustomer?.email && (
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-orange-500 font-bold">
                          ✉
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs uppercase tracking-widest text-slate-400 font-semibold mb-2 block">
                      Telefono
                    </label>
                    <div className="relative">
                      <input
                        value={selectedCustomer?.phone || ""}
                        onChange={(e) =>
                          selectedCustomer &&
                          patchCustomer(selectedCustomer.id, {
                            phone: e.target.value,
                          } as any)
                        }
                        className="w-full bg-slate-800/50 border border-slate-700/60 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-600/60 focus:bg-slate-800"
                      />
                      {selectedCustomer?.phone && (
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-blue-500 font-bold">
                          ☎
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <label
                      className={`text-xs uppercase tracking-widest font-semibold mb-2 flex items-center gap-2 ${
                        darkMode ? "text-slate-400" : "text-slate-600"
                      }`}
                    >
                      <CalendarDays className="w-4 h-4" />
                      Compleanno
                    </label>
                    <input
                      type="date"
                      value={selectedBirth || ""}
                      onChange={(e) => {
                        if (!selectedCustomer) return;
                        const key = patchBirthDateKey(selectedCustomer);
                        patchCustomer(selectedCustomer.id, {
                          [key]: e.target.value || null,
                        } as any);
                      }}
                      className={`w-full rounded-lg px-3 py-2 text-sm border transition-colors ${
                        darkMode
                          ? "bg-slate-800/50 border-slate-700/60 text-slate-100 focus:outline-none focus:border-blue-600/60"
                          : "bg-slate-100 border-slate-400/60 text-slate-900 focus:outline-none focus:border-blue-600/60"
                      }`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      className={`text-xs uppercase tracking-widest font-semibold mb-2 flex items-center gap-2 block ${
                        darkMode ? "text-slate-400" : "text-slate-600"
                      }`}
                    >
                      <Zap className="w-4 h-4" />
                      Punti Fedeltà
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        value={
                          editingIds.has(selectedCustomer?.id || "")
                            ? (editValues[
                                `${selectedCustomer?.id}_loyalty_points`
                              ] ?? getLoyaltyPoints(selectedCustomer))
                            : getLoyaltyPoints(selectedCustomer)
                        }
                        onChange={(e) => {
                          if (!selectedCustomer) return;
                          startEditField(
                            selectedCustomer.id,
                            "loyalty_points",
                            parseInt(e.target.value) || 0,
                          );
                        }}
                        disabled={!editingIds.has(selectedCustomer?.id || "")}
                        className={`flex-1 rounded-lg px-3 py-2 text-sm border transition-colors disabled:opacity-75 ${
                          darkMode
                            ? "bg-slate-800/50 border-slate-700/60 text-slate-100 focus:outline-none focus:border-blue-600/60 disabled:cursor-not-allowed"
                            : "bg-slate-100 border-slate-400/60 text-slate-900 focus:outline-none focus:border-blue-600/60 disabled:cursor-not-allowed"
                        }`}
                      />
                      {editingIds.has(selectedCustomer?.id || "") ? (
                        <div className="flex gap-1">
                          <button
                            onClick={() =>
                              selectedCustomer &&
                              saveEditField(
                                selectedCustomer.id,
                                "loyalty_points",
                              )
                            }
                            className={`px-2 py-2 rounded-lg border font-semibold text-xs transition-colors ${
                              darkMode
                                ? "border-emerald-600/60 bg-emerald-600/20 text-emerald-100 hover:bg-emerald-600/35"
                                : "border-emerald-600/60 bg-emerald-600/20 text-emerald-100 hover:bg-emerald-600/35"
                            }`}
                            title="Salva"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() =>
                              selectedCustomer &&
                              cancelEdit(selectedCustomer.id)
                            }
                            className={`px-2 py-2 rounded-lg border font-semibold text-xs transition-colors ${
                              darkMode
                                ? "border-slate-600/60 bg-slate-700/30 hover:bg-slate-700/50 text-slate-100"
                                : "border-slate-400/60 bg-slate-200/30 hover:bg-slate-200/50 text-slate-900"
                            }`}
                            title="Annulla"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            if (!selectedCustomer) return;
                            startEditField(
                              selectedCustomer.id,
                              "loyalty_points",
                              getLoyaltyPoints(selectedCustomer),
                            );
                          }}
                          className={`px-2 py-2 rounded-lg border font-semibold text-xs transition-colors ${
                            darkMode
                              ? "border-slate-600/60 bg-slate-700/30 hover:bg-slate-700/50 text-slate-100"
                              : "border-slate-400/60 bg-slate-200/30 hover:bg-slate-200/50 text-slate-900"
                          }`}
                          title="Modifica"
                        >
                          Edit
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {hasMarketing && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label
                        className={`text-xs uppercase tracking-widest font-semibold mb-2 flex items-center gap-2 block ${
                          darkMode ? "text-slate-400" : "text-slate-600"
                        }`}
                      >
                        <ShieldCheck className="w-4 h-4" />
                        Consenso Marketing
                      </label>
                      <button
                        onClick={() => {
                          if (!selectedCustomer) return;
                          patchCustomer(selectedCustomer.id, {
                            marketing_consent:
                              !selectedCustomer.marketing_consent,
                            marketing_consent_at: new Date().toISOString(),
                            marketing_consent_source: "admin",
                          } as any);
                        }}
                        className={`w-full rounded-lg px-3 py-2 text-sm font-bold transition-colors ${
                          selectedCustomer?.marketing_consent
                            ? "bg-emerald-600/20 text-emerald-100 border border-emerald-600/60"
                            : darkMode
                              ? "bg-slate-800/50 text-slate-300 border border-slate-700/60"
                              : "bg-slate-200/50 text-slate-700 border border-slate-400/60"
                        }`}
                      >
                        {selectedCustomer?.marketing_consent
                          ? "✅ ATTIVO"
                          : "INATTIVO"}
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <label
                    className={`text-xs uppercase tracking-widest font-semibold mb-3 flex items-center gap-2 block ${
                      darkMode ? "text-slate-400" : "text-slate-600"
                    }`}
                  >
                    <Tag className="w-4 h-4" />
                    Tags
                  </label>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {getTags(selectedCustomer).map((t) => (
                      <span
                        key={t}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                          darkMode
                            ? "bg-slate-700/40 border-slate-600/40 text-slate-200 hover:bg-slate-700/60"
                            : "bg-slate-300/60 border-slate-400/40 text-slate-800 hover:bg-slate-300/80"
                        }`}
                      >
                        {t}
                        <button
                          onClick={() =>
                            selectedCustomer &&
                            removeTag(selectedCustomer.id, t)
                          }
                          className="rounded hover:opacity-80 p-0.5"
                          title="Rimuovi"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && selectedCustomer) {
                          e.preventDefault();
                          addTag(selectedCustomer.id, tagInput);
                          setTagInput("");
                        }
                      }}
                      placeholder="Nuovo tag..."
                      className={`flex-1 rounded-lg px-3 py-2 text-sm border transition-colors ${
                        darkMode
                          ? "bg-slate-800/50 border-slate-700/60 text-slate-100 focus:outline-none focus:border-blue-600/60"
                          : "bg-slate-100 border-slate-400/60 text-slate-900 focus:outline-none focus:border-blue-600/60"
                      }`}
                    />
                    <ModernButton
                      onClick={() => {
                        if (selectedCustomer) {
                          addTag(selectedCustomer.id, tagInput);
                          setTagInput("");
                        }
                      }}
                      variant="primary"
                      title="Aggiungi"
                    >
                      <Plus className="w-4 h-4" />
                    </ModernButton>
                  </div>
                </div>

                <div>
                  <div
                    className={`text-xs uppercase tracking-widest font-semibold mb-3 ${
                      darkMode ? "text-slate-400" : "text-slate-600"
                    }`}
                  >
                    Storico Prenotazioni ({history.length})
                  </div>
                  {loadingHistory ? (
                    <div
                      className={`text-sm ${
                        darkMode ? "text-slate-400" : "text-slate-600"
                      }`}
                    >
                      Caricamento...
                    </div>
                  ) : history.length === 0 ? (
                    <div
                      className={`text-sm ${
                        darkMode ? "text-slate-400" : "text-slate-600"
                      }`}
                    >
                      Nessuna prenotazione.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-auto">
                      {history.map((h) => (
                        <div
                          key={h.id}
                          className={`rounded-lg border p-3 text-sm transition-colors ${
                            darkMode
                              ? "bg-slate-800/30 border-slate-700/30"
                              : "bg-slate-200/30 border-slate-400/30"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-semibold ${
                                darkMode ? "text-slate-100" : "text-slate-900"
                              }`}
                            >
                              {formatDateIT(h.date)} · {formatTimeIT(h.time)}
                            </span>
                            <span
                              className={`px-2 py-1 rounded text-xs font-bold ${statusBadge(
                                h.status,
                              )}`}
                            >
                              {h.status}
                            </span>
                          </div>
                          <div
                            className={`mt-1 text-xs ${
                              darkMode ? "text-slate-400" : "text-slate-600"
                            }`}
                          >
                            {h.pax} pax · Area: {getAreaLabel(h.area)} · Tavolo:{" "}
                            {h.table_number || "—"}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </ModernCard>
          </div>
        </div>
      </main>

      {campaignOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <ModernCard className="w-full max-w-md">
            <div
              className={`px-6 py-4 border-b flex items-center justify-between transition-colors ${
                darkMode ? "border-slate-700/50" : "border-slate-300/50"
              }`}
            >
              <div
                className={`text-lg font-bold ${
                  darkMode ? "text-slate-100" : "text-slate-900"
                }`}
              >
                Campagna Email
              </div>
              <button
                onClick={() => setCampaignOpen(false)}
                className={`transition-colors ${
                  darkMode
                    ? "text-slate-400 hover:text-slate-100"
                    : "text-slate-600 hover:text-slate-900"
                }`}
                title="Chiudi"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label
                  className={`text-xs uppercase tracking-widest font-semibold mb-2 block ${
                    darkMode ? "text-slate-400" : "text-slate-600"
                  }`}
                >
                  Oggetto
                </label>
                <input
                  value={campSubject}
                  onChange={(e) => setCampSubject(e.target.value)}
                  className={`w-full rounded-lg px-3 py-2 text-sm border transition-colors ${
                    darkMode
                      ? "bg-slate-800/50 border-slate-700/60 text-slate-100 focus:outline-none focus:border-blue-600/60"
                      : "bg-slate-100 border-slate-400/60 text-slate-900 focus:outline-none focus:border-blue-600/60"
                  }`}
                />
              </div>

              <div>
                <label
                  className={`text-xs uppercase tracking-widest font-semibold mb-2 block ${
                    darkMode ? "text-slate-400" : "text-slate-600"
                  }`}
                >
                  Messaggio
                </label>
                <textarea
                  value={campMessage}
                  onChange={(e) => setCampMessage(e.target.value)}
                  rows={5}
                  className={`w-full rounded-lg px-3 py-2 text-sm border transition-colors resize-none ${
                    darkMode
                      ? "bg-slate-800/50 border-slate-700/60 text-slate-100 focus:outline-none focus:border-blue-600/60"
                      : "bg-slate-100 border-slate-400/60 text-slate-900 focus:outline-none focus:border-blue-600/60"
                  }`}
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="only_consented"
                  checked={campOnlyConsented}
                  onChange={(e) => setCampOnlyConsented(e.target.checked)}
                  className="rounded"
                />
                <label
                  htmlFor="only_consented"
                  className={`text-sm ${
                    darkMode ? "text-slate-300" : "text-slate-700"
                  }`}
                >
                  Solo clienti con consenso marketing
                </label>
              </div>

              <div>
                <label
                  className={`text-xs uppercase tracking-widest font-semibold mb-2 block ${
                    darkMode ? "text-slate-400" : "text-slate-600"
                  }`}
                >
                  Filtra per tag (opzionale)
                </label>

                {campTags.length > 0 ? (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {campTags.map((t) => (
                      <span
                        key={t}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                          darkMode
                            ? "bg-slate-700/40 border-slate-600/40 text-slate-200"
                            : "bg-slate-300/60 border-slate-400/40 text-slate-800"
                        }`}
                      >
                        {t}
                        <button
                          onClick={() => removeCampTag(t)}
                          className="rounded hover:opacity-80 p-0.5"
                          title="Rimuovi tag"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <div
                    className={`text-xs mb-2 ${
                      darkMode ? "text-slate-500" : "text-slate-600"
                    }`}
                  >
                    Nessun filtro tag. Verranno inclusi tutti i clienti (salvo
                    consenso).
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    value={campTagInput}
                    onChange={(e) => setCampTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCampTag(campTagInput);
                        setCampTagInput("");
                      }
                    }}
                    placeholder="Es: VIP, Compleanno, Aziendale..."
                    className={`flex-1 rounded-lg px-3 py-2 text-sm border transition-colors ${
                      darkMode
                        ? "bg-slate-800/50 border-slate-700/60 text-slate-100 focus:outline-none focus:border-blue-600/60"
                        : "bg-slate-100 border-slate-400/60 text-slate-900 focus:outline-none focus:border-blue-600/60"
                    }`}
                  />
                  <ModernButton
                    onClick={() => {
                      addCampTag(campTagInput);
                      setCampTagInput("");
                    }}
                    variant="primary"
                    title="Aggiungi filtro tag"
                  >
                    <Plus className="w-4 h-4" />
                    Tag
                  </ModernButton>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setCampaignOpen(false)}
                  className={`flex-1 px-4 py-2 rounded-lg border font-semibold text-sm transition-colors ${
                    darkMode
                      ? "border-slate-700/60 text-slate-100 hover:bg-slate-800/50"
                      : "border-slate-400/60 text-slate-900 hover:bg-slate-200/50"
                  }`}
                >
                  Annulla
                </button>
                <ModernButton
                  onClick={sendCampaign}
                  disabled={sendingCampaign}
                  variant="accent"
                  className="flex-1"
                >
                  {sendingCampaign ? "Invio..." : "Invia"}
                </ModernButton>
              </div>
            </div>
          </ModernCard>
        </div>
      )}
    </div>
  );
}