"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  UserRound,
  Users,
  X,
} from "lucide-react";

import { MobileQuickNav } from "../_components/MobileQuickNav";
import { NoraMobilePromptLink } from "../_components/NoraMobilePromptLink";
import { useActiveRestaurantDisplayName } from "../_components/useActiveRestaurantDisplayName";

type MobileCustomerReservation = {
  id: string;
  date: string;
  time: string;
  pax: number;
  status: string;
};

type MobileCustomer = {
  id: string;
  name: string;
  phone: string;
  phoneNormalized: string;
  email: string;
  notes: string;
  tags: string[];
  marketingConsent: boolean;
  status: string;
  createdAt: string;
  updatedAt: string;
  missing: string[];
  reservationCount: number;
  nextReservation: MobileCustomerReservation | null;
  lastReservation: MobileCustomerReservation | null;
};

type CustomersResponse = {
  ok: boolean;
  summary?: {
    total: number;
    withPhone: number;
    withEmail: number;
    withNotes: number;
    marketingConsent: number;
    withReservations: number;
    missingContact: number;
  };
  items?: MobileCustomer[];
  error?: string;
};

type Filter = "all" | "notes" | "upcoming" | "missing" | "marketing";

const filters: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "Tutti" },
  { id: "notes", label: "Con note" },
  { id: "upcoming", label: "Prossimi" },
  { id: "missing", label: "Contatto mancante" },
  { id: "marketing", label: "Marketing" },
];

function initials(name: string) {
  return (name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function normalizeSearch(value: string) {
  return value.trim().toLowerCase();
}

function formatDate(value: string) {
  if (!value) return "Non indicata";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("it-IT", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  }).format(date);
}

function phoneHref(item: MobileCustomer) {
  return item.phoneNormalized ? `tel:${item.phoneNormalized}` : "";
}

function whatsappHref(item: MobileCustomer) {
  const digits = item.phoneNormalized.replace(/[^\d]/g, "");
  if (!digits) return "";
  const phone = digits.startsWith("39") ? digits : `39${digits}`;
  return `https://wa.me/${phone}`;
}

function mailHref(item: MobileCustomer) {
  return item.email ? `mailto:${item.email}` : "";
}

function buildNoraPrompt(item: MobileCustomer) {
  return [
    `Controlliamo il cliente ${item.name}.`,
    item.reservationCount ? `Storico prenotazioni: ${item.reservationCount}.` : "Nessuna prenotazione collegata trovata.",
    item.nextReservation
      ? `Prossima prenotazione: ${formatDate(item.nextReservation.date)} ${item.nextReservation.time || ""}, ${item.nextReservation.pax} coperti.`
      : "",
    "Aiutami a preparare la prossima mossa prima di contattarlo, senza inventare dati e senza inviare messaggi.",
  ]
    .filter(Boolean)
    .join(" ");
}

function isSafeFocusParam(value: string) {
  return /^[a-zA-Z0-9_-]{1,120}$/.test(value);
}

export default function MobileCustomersPage() {
  const restaurantDisplayName = useActiveRestaurantDisplayName();
  const [focusCustomerId, setFocusCustomerId] = useState("");
  const [items, setItems] = useState<MobileCustomer[]>([]);
  const [summary, setSummary] = useState<CustomersResponse["summary"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<MobileCustomer | null>(null);
  const [appliedFocusCustomerId, setAppliedFocusCustomerId] = useState("");

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      const trimmed = search.trim();
      if (trimmed.length >= 2) params.set("search", trimmed);

      const response = await fetch(`/api/admin/mobile/customers?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await response.json()) as CustomersResponse;

      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Clienti mobile non disponibili.");
      }

      setItems(Array.isArray(data.items) ? data.items : []);
      setSummary(data.summary || null);
    } catch (err) {
      setItems([]);
      setSummary(null);
      setError(err instanceof Error ? err.message : "Clienti mobile non disponibili.");
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadCustomers();
    }, 220);
    return () => window.clearTimeout(timeout);
  }, [loadCustomers]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const customer = params.get("customer") || "";
    if (isSafeFocusParam(customer)) setFocusCustomerId(customer);
  }, []);

  useEffect(() => {
    if (!focusCustomerId || appliedFocusCustomerId === focusCustomerId || loading) {
      return;
    }

    const focusedCustomer = items.find((item) => item.id === focusCustomerId);

    if (!focusedCustomer) return;

    setSelected(focusedCustomer);
    setAppliedFocusCustomerId(focusCustomerId);
  }, [appliedFocusCustomerId, focusCustomerId, items, loading]);

  const visibleItems = useMemo(() => {
    const q = normalizeSearch(search);
    return items.filter((item) => {
      if (filter === "notes" && !item.notes) return false;
      if (filter === "upcoming" && !item.nextReservation) return false;
      if (filter === "missing" && !item.missing.length) return false;
      if (filter === "marketing" && !item.marketingConsent) return false;

      if (!q) return true;
      return [
        item.name,
        item.phone,
        item.email,
        item.notes,
        item.tags.join(" "),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [filter, items, search]);

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-3xl flex-col bg-[#F6F8F7] text-[#172026]">
      <header className="sticky top-0 z-20 border-b border-[#DDE5E1] bg-[#071012] px-4 pb-4 pt-4 text-white shadow-lg shadow-black/15">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/admin/mobile"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] active:bg-white/[0.14]"
            aria-label="Torna al mobile hub"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>

          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold uppercase tracking-[0.18em] text-[#8DE7D7]">
              {restaurantDisplayName}
            </p>
            <h1 className="mt-1 truncate text-2xl font-bold">Clienti</h1>
          </div>

          <button
            type="button"
            onClick={() => void loadCustomers()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] active:bg-white/[0.14]"
            aria-label="Aggiorna clienti"
          >
            <RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-white/[0.08] px-3 py-2 text-sm text-white/78">
          <UserRound className="h-4 w-4 text-[#8DE7D7]" />
          <span>Rubrica essenziale da telefono, senza modifiche automatiche</span>
        </div>
      </header>

      <MobileQuickNav />

      <section className="shrink-0 space-y-3 border-b border-[#E7ECE9] bg-white px-4 py-3">
        <div className="flex items-center gap-2 rounded-2xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2.5">
          <Search className="h-5 w-5 text-[#155E63]" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Cerca clienti"
            placeholder="Cerca nome, telefono, email, nota..."
            className="min-w-0 flex-1 bg-transparent text-base font-semibold text-[#172026] outline-none placeholder:text-[#8A989D]"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <div className="rounded-2xl bg-[#0B3B3F] px-4 py-3 text-white">
            <div className="text-xl font-bold">{summary?.total ?? 0}</div>
            <div className="whitespace-nowrap text-xs font-semibold text-white/74">Clienti</div>
          </div>
          <div className="rounded-2xl bg-[#E7F8F2] px-4 py-3 text-[#0B5F4A]">
            <div className="text-xl font-bold">{summary?.withReservations ?? 0}</div>
            <div className="whitespace-nowrap text-xs font-semibold">Con storico</div>
          </div>
          <div className="rounded-2xl bg-[#FFF3D7] px-4 py-3 text-[#8A5300]">
            <div className="text-xl font-bold">{summary?.missingContact ?? 0}</div>
            <div className="whitespace-nowrap text-xs font-semibold">Da completare</div>
          </div>
          <div className="rounded-2xl bg-[#EEF2FF] px-4 py-3 text-[#33408A]">
            <div className="text-xl font-bold">{summary?.withNotes ?? 0}</div>
            <div className="whitespace-nowrap text-xs font-semibold">Con note</div>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`min-h-10 shrink-0 rounded-2xl px-4 text-sm font-black ${
                filter === item.id
                  ? "bg-[#155E63] text-white"
                  : "bg-[#F3F6F5] text-[#52615B]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {error ? (
        <div className="mx-4 mt-4 rounded-[1.4rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900">
          {error}
        </div>
      ) : null}

      <section className="flex-1 overflow-y-auto px-4 pb-6 pt-4">
        {visibleItems.length ? (
          <div className="space-y-3">
            {visibleItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item)}
                className="w-full rounded-[1.5rem] border border-[#DDE5E1] bg-white p-4 text-left shadow-sm active:bg-[#F8FAF9]"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#DDF6F1] text-sm font-black text-[#155E63]">
                    {initials(item.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="truncate text-lg font-black">{item.name}</h2>
                        <p className="mt-1 truncate text-sm font-semibold text-[#66736E]">
                          {item.phone || item.email || "Contatto da completare"}
                        </p>
                      </div>
                      <ChevronRight className="h-5 w-5 shrink-0 text-[#9BA8AD]" />
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {item.nextReservation ? (
                        <span className="rounded-full bg-[#E7F8F2] px-3 py-1 text-xs font-black text-[#0B5F4A]">
                          Prossima {formatDate(item.nextReservation.date)}
                        </span>
                      ) : null}
                      {item.reservationCount ? (
                        <span className="rounded-full bg-[#F0F2F5] px-3 py-1 text-xs font-black text-[#52615B]">
                          {item.reservationCount} prenotazioni
                        </span>
                      ) : null}
                      {item.notes ? (
                        <span className="rounded-full bg-[#FFF3D7] px-3 py-1 text-xs font-black text-[#8A5300]">
                          Note
                        </span>
                      ) : null}
                      {item.missing.length ? (
                        <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-black text-rose-800">
                          {item.missing[0]}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-[1.5rem] border border-dashed border-[#DDE5E1] bg-white px-4 py-10 text-center">
            <Users className="mx-auto h-9 w-9 text-[#9BA8AD]" />
            <p className="mt-3 text-sm font-bold text-[#52615B]">
              {loading ? "Caricamento clienti..." : "Nessun cliente trovato."}
            </p>
          </div>
        )}
      </section>

      {selected ? (
        <div className="fixed inset-0 z-40 flex items-end bg-black/45">
          <section className="max-h-[88dvh] w-full overflow-y-auto rounded-t-[2rem] bg-white shadow-2xl">
            <div className="sticky top-0 z-10 border-b border-[#EEF0F2] bg-white px-4 pb-3 pt-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-[#155E63]">
                    Scheda cliente
                  </p>
                  <h2 className="mt-1 text-2xl font-black leading-tight text-[#172026]">
                    {selected.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F0F2F5] text-[#52615B]"
                  aria-label="Chiudi dettaglio cliente"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="space-y-4 px-4 pb-28 pt-4">
              <div className="rounded-3xl bg-[#EEFDF8] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#155E63] text-white">
                    <MessageCircle className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-[#155E63]">
                      Nora suggerisce
                    </h3>
                    <p className="mt-1 text-base font-semibold leading-6 text-[#172026]">
                      Leggi note e storico prima di contattarlo. Posso aiutarti a preparare il messaggio, ma non invio nulla da qui.
                    </p>
                  </div>
                </div>
              </div>

              <section className="rounded-3xl border border-[#DDE5E1] p-4">
                <h3 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                  Contatti
                </h3>
                <div className="mt-3 divide-y divide-[#EEF0F2]">
                  {[
                    ["Telefono", selected.phone || "Non indicato"],
                    ["Email", selected.email || "Non indicata"],
                    ["Marketing", selected.marketingConsent ? "Consenso presente" : "Non indicato"],
                    ["Stato", selected.status || "Attivo"],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-4 py-2">
                      <span className="text-sm font-semibold text-[#66736E]">{label}</span>
                      <span className="max-w-[58%] text-right text-sm font-black text-[#172026]">
                        {value}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-3xl border border-[#DDE5E1] p-4">
                <h3 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                  Storico essenziale
                </h3>
                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between rounded-2xl bg-[#F8FAF9] px-3 py-3">
                    <span className="text-sm font-semibold text-[#66736E]">Prenotazioni</span>
                    <span className="text-sm font-black">{selected.reservationCount}</span>
                  </div>
                  {selected.nextReservation ? (
                    <div className="rounded-2xl bg-[#E7F8F2] px-3 py-3 text-sm font-semibold text-[#0B5F4A]">
                      Prossima: {formatDate(selected.nextReservation.date)}{" "}
                      {selected.nextReservation.time || ""} · {selected.nextReservation.pax} coperti
                    </div>
                  ) : selected.lastReservation ? (
                    <div className="rounded-2xl bg-[#F8FAF9] px-3 py-3 text-sm font-semibold text-[#52615B]">
                      Ultima: {formatDate(selected.lastReservation.date)}{" "}
                      {selected.lastReservation.time || ""}
                    </div>
                  ) : (
                    <p className="rounded-2xl bg-[#F8FAF9] px-3 py-3 text-sm font-semibold text-[#52615B]">
                      Nessuna prenotazione collegata trovata.
                    </p>
                  )}
                </div>
              </section>

              {selected.notes ? (
                <section className="rounded-3xl border border-amber-200 bg-amber-50 p-4">
                  <h3 className="text-sm font-black uppercase tracking-[0.14em] text-amber-900">
                    Note cliente
                  </h3>
                  <p className="mt-3 text-base font-semibold leading-6 text-amber-950">
                    {selected.notes}
                  </p>
                </section>
              ) : null}

              {selected.tags.length ? (
                <section className="rounded-3xl border border-[#DDE5E1] p-4">
                  <h3 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                    Tag
                  </h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selected.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[#F0F2F5] px-3 py-1 text-xs font-black text-[#52615B]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>

            <div className="fixed inset-x-0 bottom-0 z-50 border-t border-[#DDE5E1] bg-white/96 px-4 py-3 backdrop-blur">
              <div className="mx-auto flex max-w-3xl gap-2 overflow-x-auto">
                {phoneHref(selected) ? (
                  <a
                    href={phoneHref(selected)}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl border border-[#DDE5E1] bg-white px-4 py-3 text-sm font-bold text-[#172026]"
                  >
                    <Phone className="h-4 w-4" />
                    Chiama
                  </a>
                ) : null}
                {whatsappHref(selected) ? (
                  <a
                    href={whatsappHref(selected)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl border border-[#DDE5E1] bg-white px-4 py-3 text-sm font-bold text-[#172026]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp
                  </a>
                ) : null}
                {mailHref(selected) ? (
                  <a
                    href={mailHref(selected)}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl border border-[#DDE5E1] bg-white px-4 py-3 text-sm font-bold text-[#172026]"
                  >
                    <Mail className="h-4 w-4" />
                    Email
                  </a>
                ) : null}
                <NoraMobilePromptLink
                  prompt={buildNoraPrompt(selected)}
                  source="mobile-customers"
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#155E63] px-4 py-3 text-sm font-bold text-white active:bg-[#104E52]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Nora
                </NoraMobilePromptLink>
                <Link
                  href={`/admin/customers?customerId=${encodeURIComponent(selected.id)}`}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#172026] px-4 py-3 text-sm font-bold text-white"
                >
                  <CalendarDays className="h-4 w-4" />
                  Scheda
                </Link>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
