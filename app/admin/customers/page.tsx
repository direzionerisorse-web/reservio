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
  Pencil,
  Trash2,
  Save,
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
  notes?: string | null;
  marketing_consent?: boolean | null;
  marketing_consent_at?: string | null;
  marketing_consent_source?: string | null;
  meta?: any;
  created_at?: string | null;
  updated_at?: string | null;
};

type CustomerDraft = {
  name: string;
  phone: string;
  email: string;
  birthDate: string;
  marketingConsent: boolean;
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

const EVENT_QUOTE_CUSTOMER_CLIPBOARD_KEY =
  "wepax:event-quote-customer-clipboard:v1";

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
  if (s.includes("confirm")) {
    return "border-emerald-500/50 bg-emerald-500/10 text-emerald-100";
  }
  if (s.includes("pending")) {
    return "border-amber-500/50 bg-amber-500/10 text-amber-100";
  }
  if (s.includes("cancel")) {
    return "border-red-500/50 bg-red-500/10 text-red-100";
  }
  if (s.includes("arriv")) {
    return "border-blue-500/50 bg-blue-500/10 text-blue-100";
  }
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
  if (Object.prototype.hasOwnProperty.call(c as any, "birth_date")) {
    return "birth_date" as const;
  }
  if (Object.prototype.hasOwnProperty.call(c as any, "birthday")) {
    return "birthday" as const;
  }
  return "birth_date" as const;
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

function ModernCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-slate-700/50 bg-slate-900/45 shadow-xl shadow-black/20 backdrop-blur-sm ${className}`}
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
    "inline-flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-xl transition-colors duration-150";

  const variantStyles = {
    default:
      "border border-slate-600/60 bg-slate-700/30 hover:bg-slate-700/50 text-slate-100 disabled:opacity-50",
    primary:
      "border border-blue-500/60 bg-blue-500/20 hover:bg-blue-500/35 text-blue-100",
    success:
      "border border-emerald-500/60 bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-100",
    accent:
      "border border-amber-500/60 bg-amber-500/20 hover:bg-amber-500/35 text-amber-100",
    danger:
      "border border-red-500/60 bg-red-500/20 hover:bg-red-500/35 text-red-100",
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
  const deepLinkSourceRaw = (searchParams.get("source") || "")
    .trim()
    .toLowerCase();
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
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [campSubject, setCampSubject] = useState("");
  const [campMessage, setCampMessage] = useState("");
  const [campOnlyConsented, setCampOnlyConsented] = useState(true);
  const [sendingCampaign, setSendingCampaign] = useState(false);
  const [darkMode, setDarkMode] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(50);
  const [filterMarketing, setFilterMarketing] = useState<"all" | "yes" | "no">(
    "all",
  );
  const [activeDeepLinkCustomerId, setActiveDeepLinkCustomerId] =
    useState<string>("");
  const [activeDeepLinkSource, setActiveDeepLinkSource] = useState<
    "event_inquiry" | "reservation" | ""
  >("");

  const [isEditing, setIsEditing] = useState(false);
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [deletingCustomer, setDeletingCustomer] = useState(false);
  const [draftCustomer, setDraftCustomer] = useState<CustomerDraft>({
    name: "",
    phone: "",
    email: "",
    birthDate: "",
    marketingConsent: false,
  });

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

  const selectedName = selectedCustomer ? getCustomerName(selectedCustomer) : "—";
  const selectedPhone = selectedCustomer?.phone
    ? normalizePhoneDigits(selectedCustomer.phone)
    : "";
  const selectedEmail = selectedCustomer?.email || "";
  const selectedBirth = getBirthDateValue(selectedCustomer);

  useEffect(() => {
    if (!selectedCustomer) {
      setIsEditing(false);
      setDraftCustomer({
        name: "",
        phone: "",
        email: "",
        birthDate: "",
        marketingConsent: false,
      });
      return;
    }

    const customerName = getCustomerName(selectedCustomer);

    setIsEditing(false);
    setDraftCustomer({
      name: customerName === "Cliente" ? "" : customerName,
      phone: selectedCustomer.phone || "",
      email: selectedCustomer.email || "",
      birthDate: getBirthDateValue(selectedCustomer) || "",
      marketingConsent: Boolean(selectedCustomer.marketing_consent),
    });
  }, [selectedCustomer]);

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

      return (
        name.toLowerCase().includes(q) ||
        (c.phone || "").toLowerCase().includes(q) ||
        (c.email || "").toLowerCase().includes(q)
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
      addToast("error", "Cliente non trovato in questo locale o non più disponibile");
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
    if (!selectedId && paginatedCustomers.length) {
      setSelectedId(paginatedCustomers[0].id);
    }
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
    if (!restaurantId) return false;

    const { error } = await supabase
      .from("customers")
      .update(patch)
      .eq("id", id)
      .eq("restaurant_id", restaurantId);

    if (error) {
      console.error(error);
      addToast("error", "Errore salvataggio cliente");
      return false;
    }

    setCustomers((prev) =>
      prev.map((c) => (c.id === id ? ({ ...c, ...patch } as any) : c)),
    );

    return true;
  };

  const updateDraft = (patch: Partial<CustomerDraft>) => {
    setDraftCustomer((prev) => ({ ...prev, ...patch }));
  };

  const saveCustomerDraft = async () => {
    if (!selectedCustomer || !restaurantId) return;

    const cleanedName = draftCustomer.name.trim();
    const cleanedPhone = draftCustomer.phone.trim();
    const cleanedEmail = draftCustomer.email.trim().toLowerCase();

    if (!cleanedName) {
      addToast("error", "Inserisci il nome del cliente");
      return;
    }

    setSavingCustomer(true);

    try {
      const birthKey = patchBirthDateKey(selectedCustomer);
      const patch: Record<string, any> = {
        name: cleanedName,
        phone: cleanedPhone || null,
        email: cleanedEmail || null,
        [birthKey]: draftCustomer.birthDate || null,
      };

      if (
        Object.prototype.hasOwnProperty.call(
          selectedCustomer as any,
          "marketing_consent",
        )
      ) {
        patch.marketing_consent = draftCustomer.marketingConsent;
        patch.marketing_consent_source = "admin";
        patch.marketing_consent_at = new Date().toISOString();
      }

      const ok = await patchCustomer(selectedCustomer.id, patch);
      if (!ok) return;

      setIsEditing(false);
      addToast("success", "Cliente salvato");
    } finally {
      setSavingCustomer(false);
    }
  };

  const cancelCustomerEdit = () => {
    if (!selectedCustomer) return;

    setDraftCustomer({
      name: getCustomerName(selectedCustomer) === "Cliente" ? "" : getCustomerName(selectedCustomer),
      phone: selectedCustomer.phone || "",
      email: selectedCustomer.email || "",
      birthDate: getBirthDateValue(selectedCustomer) || "",
      marketingConsent: Boolean(selectedCustomer.marketing_consent),
    });

    setIsEditing(false);
  };

  const deleteSelectedCustomer = async () => {
    if (!selectedCustomer || !restaurantId) return;

    const ok = window.confirm(
      `Eliminare definitivamente il cliente "${selectedName}" dalla rubrica?`,
    );

    if (!ok) return;

    setDeletingCustomer(true);

    try {
      const { error } = await supabase
        .from("customers")
        .delete()
        .eq("id", selectedCustomer.id)
        .eq("restaurant_id", restaurantId);

      if (error) {
        console.error(error);
        addToast("error", "Errore eliminazione cliente");
        return;
      }

      setCustomers((prev) => prev.filter((c) => c.id !== selectedCustomer.id));
      setHistory([]);
      setIsEditing(false);

      const next = customers.find((c) => c.id !== selectedCustomer.id);
      setSelectedId(next?.id || "");

      addToast("success", "Cliente eliminato");
    } finally {
      setDeletingCustomer(false);
    }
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
          tags: [],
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

  const inputClass = `w-full rounded-xl px-3 py-2.5 text-sm border transition-colors ${
    darkMode
      ? "bg-slate-800/50 border-slate-700/60 text-slate-100 focus:outline-none focus:border-blue-500/70 disabled:bg-slate-900/40 disabled:text-slate-400"
      : "bg-white border-slate-300 text-slate-900 focus:outline-none focus:border-blue-600/70 disabled:bg-slate-100 disabled:text-slate-500"
  }`;

  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${
        darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"
      }`}
    >
      <div className="fixed top-4 right-4 z-50 space-y-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`rounded-xl px-4 py-3 font-semibold flex items-center gap-2 shadow-xl ${
              t.type === "success"
                ? "bg-emerald-600/20 border border-emerald-500/60 text-emerald-100"
                : t.type === "error"
                  ? "bg-red-600/20 border border-red-500/60 text-red-100"
                  : "bg-blue-600/20 border border-blue-500/60 text-blue-100"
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
            ? "border-slate-700/50 bg-slate-950/80 backdrop-blur-xl"
            : "border-slate-300/50 bg-slate-100/80 backdrop-blur-xl"
        }`}
      >
        <div className="px-6 py-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div
                className={`h-12 w-12 rounded-2xl border flex items-center justify-center transition-colors ${
                  darkMode
                    ? "bg-gradient-to-br from-blue-500/35 to-cyan-500/20 border-blue-400/40"
                    : "bg-gradient-to-br from-blue-100 to-cyan-50 border-blue-300"
                }`}
              >
                <Users
                  className={`w-6 h-6 ${
                    darkMode ? "text-blue-100" : "text-blue-700"
                  }`}
                />
              </div>

              <div>
                <div
                  className={`text-2xl font-black tracking-tight ${
                    darkMode ? "text-slate-100" : "text-slate-900"
                  }`}
                >
                  Rubrica Clienti
                  <span
                    className={`ml-2 text-sm font-semibold ${
                      darkMode ? "text-blue-200" : "text-blue-700"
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
                  Contatti, storico prenotazioni, consenso e comunicazioni.
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <ModernButton onClick={loadAll} title="Ricarica" variant="default">
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                Ricarica
              </ModernButton>

              <ModernButton onClick={exportCsv} title="Esporta CSV" variant="default">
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
                className={`p-2 rounded-xl border transition-colors ${
                  darkMode
                    ? "border-slate-700/60 bg-slate-800/40 hover:bg-slate-800/70 text-slate-300"
                    : "border-slate-400/60 bg-slate-200/50 hover:bg-slate-200 text-slate-700"
                }`}
                title={darkMode ? "Light mode" : "Dark mode"}
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-2 flex-1 rounded-2xl border border-slate-700/50 bg-slate-900/45 px-4 py-3">
              <Search
                className={`w-4 h-4 flex-shrink-0 ${
                  darkMode ? "text-slate-400" : "text-slate-600"
                }`}
              />
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cerca per nome, telefono o email..."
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
              <span className={darkMode ? "text-blue-200" : "text-blue-700"}>
                {filteredCustomers.length}
              </span>
              / {customers.length}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={filterMarketing}
              onChange={(e) => {
                setFilterMarketing(e.target.value as any);
                setCurrentPage(1);
              }}
              className={`px-3 py-2 text-sm rounded-xl border transition-colors ${
                darkMode
                  ? "bg-slate-800/70 border-slate-700/60 text-slate-100 focus:border-blue-500/60"
                  : "bg-white border-slate-300 text-slate-900 focus:border-blue-600/60"
              } focus:outline-none`}
            >
              <option value="all">Tutti i clienti</option>
              <option value="yes">Con consenso marketing</option>
              <option value="no">Senza consenso marketing</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => {
                setSelectedLetter("ALL");
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 text-sm font-semibold rounded-xl transition-colors ${
                selectedLetter === "ALL"
                  ? "bg-blue-500/35 text-blue-100 border border-blue-400/60"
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
                  onClick={() => {
                    if (!enabled) return;
                    setSelectedLetter(L);
                    setCurrentPage(1);
                  }}
                  disabled={!enabled}
                  className={`w-8 h-8 text-xs font-bold rounded-xl transition-colors ${
                    active
                      ? "bg-amber-500/35 text-amber-100 border border-amber-400/60"
                      : enabled
                        ? "text-slate-400 hover:text-slate-100 hover:bg-slate-700/30"
                        : "text-slate-700 cursor-not-allowed"
                  }`}
                >
                  {L}
                </button>
              );
            })}
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-600/40 bg-red-600/10 px-4 py-2 text-sm text-red-100">
              {errorMsg}
            </div>
          )}
        </div>
      </header>

      <main className="px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <ModernCard>
              <div className="px-4 py-4 border-b border-slate-700/50 flex items-center justify-between">
                <div className="text-base font-bold text-slate-100">
                  Contatti
                  <span className="ml-2 text-xs text-slate-400">
                    {selectedLetter === "ALL" ? "Tutti" : selectedLetter}
                  </span>
                </div>
              </div>

              <div className="max-h-[calc(100vh-300px)] overflow-auto">
                {filteredCustomers.length === 0 ? (
                  <div className="p-4 text-sm text-slate-400">
                    Nessun contatto trovato.
                  </div>
                ) : (
                  paginatedCustomers.map((c) => {
                    const active = c.id === selectedId;
                    const name = getCustomerName(c);
                    const phoneDigits = normalizePhoneDigits(c.phone);

                    return (
                      <button
                        key={c.id}
                        onClick={() => setSelectedId(c.id)}
                        className={`w-full text-left px-4 py-4 border-b border-slate-700/30 transition-colors ${
                          active
                            ? "bg-gradient-to-r from-blue-500/18 to-cyan-500/8 border-l-4 border-l-blue-400"
                            : "hover:bg-slate-800/45"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`h-10 w-10 rounded-2xl flex items-center justify-center text-sm font-black ${
                              active
                                ? "bg-blue-500/30 text-blue-50"
                                : "bg-slate-800 text-slate-300"
                            }`}
                          >
                            {getInitials(name)}
                          </div>

                          <div className="min-w-0">
                            <div
                              className={`font-black text-lg leading-tight truncate ${
                                active ? "text-blue-50" : "text-slate-100"
                              }`}
                            >
                              {name}
                            </div>
                            <div className="mt-1 text-xs text-slate-400 flex items-center gap-2">
                              <span>📞 {phoneDigits || "—"}</span>
                              <span>•</span>
                              <span className="truncate">{c.email || "—"}</span>
                            </div>
                          </div>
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
                      className={`px-2 py-1 rounded-lg transition-colors disabled:opacity-50 ${
                        darkMode ? "hover:bg-slate-700/40" : "hover:bg-slate-300/40"
                      }`}
                    >
                      ← Prec.
                    </button>

                    <button
                      onClick={() =>
                        setCurrentPage((p) => Math.min(totalPages, p + 1))
                      }
                      disabled={currentPage === totalPages}
                      className={`px-2 py-1 rounded-lg transition-colors disabled:opacity-50 ${
                        darkMode ? "hover:bg-slate-700/40" : "hover:bg-slate-300/40"
                      }`}
                    >
                      Succ. →
                    </button>
                  </div>
                </div>
              )}
            </ModernCard>
          </div>

          <div className="lg:col-span-2">
            <ModernCard>
              <div
                className={`px-6 py-5 border-b transition-colors rounded-t-2xl ${
                  darkMode
                    ? "border-slate-700/50 bg-gradient-to-r from-slate-900 via-slate-900 to-blue-950/45"
                    : "border-slate-300/50 bg-gradient-to-r from-white to-blue-50"
                }`}
              >
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div
                    className={`text-xs uppercase tracking-widest font-semibold ${
                      darkMode ? "text-blue-200" : "text-blue-700"
                    }`}
                  >
                    Scheda Cliente
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {selectedCustomer?.created_at ? (
                      <div
                        className={`text-xs font-semibold ${
                          darkMode ? "text-slate-400" : "text-slate-600"
                        }`}
                        title="Creato il"
                      >
                        Creato:{" "}
                        <span className={darkMode ? "text-slate-200" : "text-slate-900"}>
                          {formatCreatedIT(selectedCustomer.created_at)}
                        </span>
                      </div>
                    ) : null}

                    {isSelectedFromDeepLink ? (
                      <div
                        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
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
                </div>

                <div className="mt-4 flex items-center justify-between gap-4 flex-wrap">
                  <div className="min-w-0 flex items-center gap-4">
                    <div
                      className={`h-16 w-16 rounded-3xl flex items-center justify-center flex-shrink-0 text-2xl font-black shadow-lg ${
                        darkMode
                          ? "bg-gradient-to-br from-blue-500/45 to-cyan-500/20 text-blue-50"
                          : "bg-gradient-to-br from-blue-100 to-cyan-50 text-blue-800"
                      }`}
                    >
                      {getInitials(selectedName)}
                    </div>

                    <div className="min-w-0">
                      <div
                        className={`text-4xl font-black leading-tight truncate ${
                          darkMode ? "text-white" : "text-slate-950"
                        }`}
                      >
                        {selectedName}
                      </div>

                      <div
                        className={`mt-2 text-sm font-semibold flex items-center gap-2 flex-wrap ${
                          darkMode ? "text-slate-300" : "text-slate-600"
                        }`}
                      >
                        <span>📞 {selectedPhone || "—"}</span>
                        <span>•</span>
                        <span className="truncate">📧 {selectedEmail || "—"}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                    {!isEditing ? (
                      <ModernButton
                        onClick={() => setIsEditing(true)}
                        disabled={!selectedCustomer}
                        variant="primary"
                        title="Modifica cliente"
                      >
                        <Pencil className="w-4 h-4" />
                        Modifica
                      </ModernButton>
                    ) : (
                      <>
                        <ModernButton
                          onClick={saveCustomerDraft}
                          disabled={!selectedCustomer || savingCustomer}
                          variant="success"
                          title="Salva cliente"
                        >
                          <Save className="w-4 h-4" />
                          {savingCustomer ? "Salvo..." : "Salva"}
                        </ModernButton>

                        <ModernButton
                          onClick={cancelCustomerEdit}
                          disabled={savingCustomer}
                          variant="default"
                          title="Annulla modifiche"
                        >
                          <X className="w-4 h-4" />
                          Annulla
                        </ModernButton>
                      </>
                    )}

                    <ModernButton
                      onClick={deleteSelectedCustomer}
                      disabled={!selectedCustomer || deletingCustomer}
                      variant="danger"
                      title="Elimina cliente"
                    >
                      <Trash2 className="w-4 h-4" />
                      {deletingCustomer ? "Elimino..." : "Elimina"}
                    </ModernButton>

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
                      href={selectedEmail ? `mailto:${selectedEmail}` : undefined}
                      disabled={!selectedEmail}
                      variant="primary"
                      title="Email"
                    >
                      <Mail className="w-4 h-4" />
                      Email
                    </ModernButton>

                    <ModernButton
                      href={
                        selectedCustomer
                          ? `/admin/events/new?${new URLSearchParams({
                              customerId: selectedCustomer.id,
                              customerName:
                                selectedName === "Cliente" ? "" : selectedName,
                              customerPhone:
                                selectedCustomer.phone || selectedPhone || "",
                              customerEmail: selectedEmail || "",
                            }).toString()}`
                          : undefined
                      }
                      disabled={!selectedCustomer}
                      variant="primary"
                      title="Crea evento per questo cliente"
                    >
                      <CalendarDays className="w-4 h-4" />
                      Crea evento
                    </ModernButton>

                    <ModernButton
                      onClick={async () => {
                        if (!selectedCustomer) return;
                        try {
                          window.localStorage.setItem(
                            EVENT_QUOTE_CUSTOMER_CLIPBOARD_KEY,
                            JSON.stringify({
                              id: selectedCustomer.id,
                              restaurantId: restaurantId || "",
                              name: selectedName === "Cliente" ? "" : selectedName,
                              phone: selectedCustomer.phone || selectedPhone || "",
                              email: selectedEmail || "",
                              copiedAt: new Date().toISOString(),
                            }),
                          );
                          await navigator.clipboard.writeText(
                            `${selectedName}\n📞 ${selectedPhone}\n📧 ${selectedEmail}`.trim(),
                          );
                          addToast("success", "Cliente pronto per il preventivo");
                        } catch {
                          addToast("error", "Errore copia appunti");
                        }
                      }}
                      title="Copia per preventivo"
                      variant="default"
                    >
                      <Copy className="w-4 h-4" />
                      Copia
                    </ModernButton>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-6">
                {!selectedCustomer ? (
                  <div className="rounded-2xl border border-slate-700/50 bg-slate-900/40 p-6 text-sm text-slate-400">
                    Seleziona un cliente dalla lista.
                  </div>
                ) : (
                  <>
                    {isEditing ? (
                      <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-sm text-blue-100">
                        Stai modificando la scheda. Premi <b>Salva</b> per registrare le modifiche.
                      </div>
                    ) : null}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs uppercase tracking-widest text-slate-400 font-semibold mb-2 block">
                          Nome
                        </label>
                        <input
                          value={isEditing ? draftCustomer.name : selectedName}
                          onChange={(e) => updateDraft({ name: e.target.value })}
                          disabled={!isEditing}
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className="text-xs uppercase tracking-widest text-slate-400 font-semibold mb-2 block">
                          Email
                        </label>
                        <input
                          value={isEditing ? draftCustomer.email : selectedEmail}
                          onChange={(e) => updateDraft({ email: e.target.value })}
                          disabled={!isEditing}
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs uppercase tracking-widest text-slate-400 font-semibold mb-2 block">
                          Telefono
                        </label>
                        <input
                          value={isEditing ? draftCustomer.phone : selectedCustomer.phone || ""}
                          onChange={(e) => updateDraft({ phone: e.target.value })}
                          disabled={!isEditing}
                          className={inputClass}
                        />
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
                          value={isEditing ? draftCustomer.birthDate : selectedBirth || ""}
                          onChange={(e) => updateDraft({ birthDate: e.target.value })}
                          disabled={!isEditing}
                          className={inputClass}
                        />
                      </div>
                    </div>

                    {hasMarketing ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label
                            className={`text-xs uppercase tracking-widest font-semibold mb-2 flex items-center gap-2 ${
                              darkMode ? "text-slate-400" : "text-slate-600"
                            }`}
                          >
                            <ShieldCheck className="w-4 h-4" />
                            Consenso Marketing
                          </label>
                          <button
                            disabled={!isEditing}
                            onClick={() =>
                              updateDraft({
                                marketingConsent: !draftCustomer.marketingConsent,
                              })
                            }
                            className={`w-full rounded-xl px-3 py-2.5 text-sm font-bold transition-colors disabled:opacity-70 ${
                              (isEditing
                                ? draftCustomer.marketingConsent
                                : selectedCustomer.marketing_consent)
                                ? "bg-emerald-500/20 text-emerald-100 border border-emerald-500/60"
                                : darkMode
                                  ? "bg-slate-800/50 text-slate-300 border border-slate-700/60"
                                  : "bg-slate-200/50 text-slate-700 border border-slate-400/60"
                            }`}
                          >
                            {(isEditing
                              ? draftCustomer.marketingConsent
                              : selectedCustomer.marketing_consent)
                              ? "ATTIVO"
                              : "INATTIVO"}
                          </button>
                        </div>
                      </div>
                    ) : null}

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
                              className={`rounded-xl border p-3 text-sm transition-colors ${
                                darkMode
                                  ? "bg-slate-800/35 border-slate-700/40"
                                  : "bg-slate-200/40 border-slate-400/30"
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
                                  className={`px-2 py-1 rounded-lg text-xs font-bold ${statusBadge(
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
                  </>
                )}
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
                  className={`w-full rounded-xl px-3 py-2 text-sm border transition-colors ${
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
                  className={`w-full rounded-xl px-3 py-2 text-sm border transition-colors resize-none ${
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

              <div className="flex gap-2">
                <button
                  onClick={() => setCampaignOpen(false)}
                  className={`flex-1 px-4 py-2 rounded-xl border font-semibold text-sm transition-colors ${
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
