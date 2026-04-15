"use client";

import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Loader2,
  Mail,
  MapPin,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
  MessageCircle,
  Minus,
  Plus,
  Sparkles,
  ArrowRight,
} from "lucide-react";

type RestaurantInfo = {
  id: string;
  slug: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  logo_url?: string | null;
};

type PublicArea = {
  id: string;
  name: string;
  public_visible?: boolean | null;
};

type PublicAreasResponse = {
  ok?: boolean;
  areas?: PublicArea[];
  error?: string;
};

type AvailabilitySlot = {
  time: string;
  remaining: number;
  capacity: number;
};

type AvailabilityResponse = {
  ok?: boolean;
  date?: string;
  closed?: boolean;
  slots?: AvailabilitySlot[];
  error?: string;
};

type ReservationInfo = {
  id: string;
  restaurant_id: string;
  restaurant_slug: string;
  restaurant_name: string;
  customer_name: string;
  email?: string | null;
  phone: string;
  date: string;
  time: string;
  pax: number;
  guests_adults?: number;
  guests_children?: number;
  area?: string | null;
  area_display?: string | null;
  status: string;
  special_requests?: string | null;
  notes?: string | null;
  qr_url?: string | null;
  qr_image_url?: string | null;
  customer_manage_token: string;
  can_modify: boolean;
  can_cancel: boolean;
  meta?: {
    customer_manage_created_at?: string | null;
    customer_manage_version?: number;
  };
};

type LookupResponse = {
  ok: boolean;
  reservation?: ReservationInfo;
  restaurant?: RestaurantInfo;
  error?: string;
};

type UpdateResponse = {
  ok?: boolean;
  reservation?: {
    id: string;
    restaurant_id: string;
    name: string;
    email?: string | null;
    phone: string;
    date: string;
    time: string;
    pax: number;
    guests_adults?: number;
    guests_children?: number;
    area?: string | null;
    area_display?: string | null;
    status?: string;
    special_requests?: string | null;
    notes?: string | null;
  };
  alternatives?: string[];
  error?: string;
  code?: string;
};

function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function safeOneLine(v: any): string {
  return String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function formatDateItalian(value: string) {
  if (!value) return "—";
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
}

function phoneForTel(raw: string) {
  const cleaned = safeOneLine(raw);
  if (!cleaned) return "";
  const hasPlus = cleaned.startsWith("+");
  const digits = cleaned.replace(/[^\d]/g, "");
  if (!digits) return "";
  return hasPlus ? `+${digits}` : digits;
}

function normalizePhoneForWhatsApp(
  phone: string | null | undefined,
): string | null {
  const raw = safeOneLine(phone);
  if (!raw) return null;

  let digits = raw.replace(/\D+/g, "");
  if (!digits) return null;

  if (digits.startsWith("00")) digits = digits.slice(2);
  if (!digits.startsWith("39") && digits.length >= 9 && digits.length <= 11) {
    digits = `39${digits}`;
  }

  return digits;
}

function parseGuestInput(value: string, fallback = 0): number {
  const raw = String(value ?? "").trim();
  if (raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.trunc(n));
}

function displayAreaLabel(reservation: ReservationInfo | null): string {
  if (!reservation) return "—";

  const pretty = safeOneLine(reservation.area_display);
  if (pretty) return pretty;

  const raw = safeOneLine(reservation.area);
  if (!raw) return "—";

  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      raw,
    );

  return isUuid ? "Area assegnata" : raw;
}

function isPublicArea(area: PublicArea) {
  return area.public_visible !== false;
}

function normalizeTextCompare(v: string | null | undefined) {
  return safeOneLine(v).toLowerCase();
}

function changed(a: string | null | undefined, b: string | null | undefined) {
  return normalizeTextCompare(a) !== normalizeTextCompare(b);
}

function WepaxWordmark({ compact = false }: { compact?: boolean }) {
  return (
    <div className={cn("flex items-center", compact ? "gap-2.5" : "gap-3")}>
      <div
        className={cn(
          "relative grid place-items-center rounded-full border border-white/10 bg-white/[0.035] text-white",
          compact ? "h-8 w-8" : "h-9 w-9",
        )}
      >
        <div
          className={cn(
            "relative leading-none text-white/92",
            compact ? "text-[13px]" : "text-[15px]",
          )}
          style={{
            fontFamily:
              'ui-serif, "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif',
          }}
        >
          WX
        </div>
      </div>

      <div className="leading-none">
        <div
          className={cn(
            "text-white/90",
            compact
              ? "text-[12px] tracking-[0.16em]"
              : "text-[13px] tracking-[0.18em]",
          )}
          style={{
            fontFamily:
              'ui-serif, "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif',
          }}
        >
          WEPAX
        </div>
        <div
          className={cn(
            "mt-1 uppercase tracking-[0.25em] text-white/30",
            compact ? "text-[7px]" : "text-[7.5px]",
          )}
        >
          Hospitality OS
        </div>
      </div>
    </div>
  );
}

function panelClass() {
  return "rounded-[1.4rem] border border-white/10 bg-[#0b1017]/92 shadow-[0_18px_46px_rgba(0,0,0,0.28)]";
}

function inputClass() {
  return "h-12 w-full rounded-[0.95rem] border border-white/10 bg-white/[0.035] px-3.5 text-[14px] text-white/92 outline-none transition duration-200 placeholder:text-white/30 focus:border-white/22 focus:bg-white/[0.055]";
}

function selectClass() {
  return "h-12 w-full rounded-[0.95rem] border border-white/10 bg-[#0b1017] px-3.5 text-[14px] text-white/92 outline-none transition duration-200 focus:border-white/22 focus:bg-[#0f1620]";
}

function textareaClass() {
  return "w-full resize-none rounded-[0.95rem] border border-white/10 bg-white/[0.035] px-3.5 py-3 text-[14px] text-white/92 outline-none transition duration-200 placeholder:text-white/30 focus:border-white/22 focus:bg-white/[0.055]";
}

function labelClass() {
  return "mb-2 block text-[10px] font-semibold uppercase tracking-[0.20em] text-white/46";
}

function SummaryCard({
  icon,
  label,
  value,
  highlight = false,
  compact = false,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  highlight?: boolean;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-[1.05rem] border transition duration-200 hover:-translate-y-[1px]",
        compact ? "p-3.5" : "p-4",
        highlight
          ? "border-amber-300/18 bg-amber-300/[0.08]"
          : "border-white/10 bg-white/[0.035] hover:bg-white/[0.05]",
      )}
    >
      <div className="flex items-center gap-3">
        <div
          className={cn(
            "grid place-items-center rounded-full text-white/82",
            compact ? "h-9 w-9" : "h-10 w-10",
            highlight ? "bg-amber-200/12" : "bg-white/[0.06]",
          )}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-[0.16em] text-white/40">
            {label}
          </div>
          <div className="mt-1 text-sm font-semibold text-white">
            {value || "—"}
          </div>
        </div>
      </div>
    </div>
  );
}

function UtilityButton({
  href,
  children,
  tone = "neutral",
}: {
  href: string;
  children: ReactNode;
  tone?: "neutral" | "danger" | "whatsapp";
}) {
  return (
    <a
      href={href}
      target={href.startsWith("http") ? "_blank" : undefined}
      rel={href.startsWith("http") ? "noopener noreferrer" : undefined}
      className={cn(
        "inline-flex min-h-10 items-center justify-center rounded-full px-4 text-xs font-semibold transition duration-200 hover:-translate-y-[1px]",
        tone === "danger"
          ? "border border-rose-300/20 bg-rose-400/[0.08] text-rose-100 hover:bg-rose-400/[0.14]"
          : tone === "whatsapp"
            ? "border border-emerald-300/20 bg-emerald-400/[0.10] text-emerald-50 hover:bg-emerald-400/[0.16]"
            : "border border-white/10 bg-white/[0.05] text-white/86 hover:bg-white/[0.09]",
      )}
    >
      {children}
    </a>
  );
}

function PremiumActionButton({
  children,
  tone = "primary",
  onClick,
  disabled,
  minWidthClass = "sm:min-w-[190px]",
}: {
  children: ReactNode;
  tone?: "primary" | "secondary" | "danger";
  onClick?: () => void | Promise<void>;
  disabled?: boolean;
  minWidthClass?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-12 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition duration-200",
        "shadow-[0_12px_32px_rgba(0,0,0,0.2)] hover:-translate-y-[1px]",
        minWidthClass,
        disabled
          ? "cursor-not-allowed border border-white/8 bg-white/[0.05] text-white/42 shadow-none"
          : tone === "primary"
            ? "border border-white/20 bg-white text-[#09101c] hover:brightness-105"
            : tone === "danger"
              ? "border border-rose-300/20 bg-rose-400/[0.08] text-rose-100 hover:bg-rose-400/[0.14]"
              : "border border-white/10 bg-white/[0.05] text-white/86 hover:bg-white/[0.09]",
      )}
    >
      {children}
    </button>
  );
}

function ChangePill({
  label,
  before,
  after,
}: {
  label: string;
  before: string;
  after: string;
}) {
  return (
    <div className="rounded-full border border-amber-200/15 bg-amber-300/[0.08] px-3 py-2 text-xs text-amber-50 transition duration-200 hover:bg-amber-300/[0.12]">
      <span className="font-semibold">{label}:</span>{" "}
      <span className="text-amber-50/70">{before || "—"}</span>
      <span className="mx-1.5 text-amber-50/45">→</span>
      <span className="font-semibold text-white">{after || "—"}</span>
    </div>
  );
}

function GuestStepper({
  label,
  value,
  min,
  onDecrease,
  onIncrease,
  onChange,
  onBlur,
  disabled,
}: {
  label: string;
  value: string;
  min: number;
  onDecrease: () => void;
  onIncrease: () => void;
  onChange: (value: string) => void;
  onBlur: () => void;
  disabled?: boolean;
}) {
  return (
    <div>
      <label className={labelClass()}>{label}</label>
      <div className="flex h-12 items-center overflow-hidden rounded-[1rem] border border-white/10 bg-white/[0.035] transition duration-200 hover:bg-white/[0.045]">
        <button
          type="button"
          onClick={onDecrease}
          disabled={disabled}
          className="grid h-full w-12 place-items-center border-r border-white/10 text-white/78 transition hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:text-white/30"
          aria-label={`Riduci ${label.toLowerCase()}`}
        >
          <Minus className="h-4 w-4" />
        </button>

        <input
          type="number"
          min={min}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          disabled={disabled}
          className="h-full w-full bg-transparent px-3 text-center text-sm font-semibold text-white outline-none"
        />

        <button
          type="button"
          onClick={onIncrease}
          disabled={disabled}
          className="grid h-full w-12 place-items-center border-l border-white/10 text-white/78 transition hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:text-white/30"
          aria-label={`Aumenta ${label.toLowerCase()}`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function CompareCard({
  title,
  icon,
  value,
  tone = "neutral",
}: {
  title: string;
  icon: ReactNode;
  value: string;
  tone?: "neutral" | "highlight";
}) {
  return (
    <div
      className={cn(
        "rounded-[1.05rem] border p-4 transition duration-200 hover:-translate-y-[1px]",
        tone === "highlight"
          ? "border-amber-300/18 bg-amber-300/[0.08]"
          : "border-white/10 bg-white/[0.03] hover:bg-white/[0.045]",
      )}
    >
      <div className="flex items-center gap-3">
        <div
          className={cn(
            "grid h-10 w-10 place-items-center rounded-full text-white/82",
            tone === "highlight" ? "bg-amber-200/12" : "bg-white/[0.06]",
          )}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-[0.16em] text-white/40">
            {title}
          </div>
          <div className="mt-1 text-sm font-semibold text-white">
            {value || "—"}
          </div>
        </div>
      </div>
    </div>
  );
}

function FeedbackBanner({
  kind,
  children,
}: {
  kind: "error" | "success" | "warning" | "info";
  children: ReactNode;
}) {
  const palette =
    kind === "error"
      ? {
          wrap: "border-rose-300/[0.15] bg-rose-400/[0.08] text-rose-100",
          icon: <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />,
        }
      : kind === "success"
        ? {
            wrap:
              "border-emerald-300/[0.15] bg-emerald-400/[0.08] text-emerald-50",
            icon: <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />,
          }
        : kind === "warning"
          ? {
              wrap:
                "border-amber-300/[0.15] bg-amber-400/[0.08] text-amber-50",
              icon: <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />,
            }
          : {
              wrap: "border-white/10 bg-white/[0.04] text-white/82",
              icon: <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />,
            };

  return (
    <div
      className={cn(
        "flex gap-3 rounded-[1.05rem] border p-4 text-sm transition duration-200",
        palette.wrap,
      )}
    >
      {palette.icon}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

async function readJsonSafe(res: Response) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export default function PublicManageReservationClient({
  slug,
  token,
}: {
  slug: string;
  token: string;
}) {
  const searchParams = useSearchParams();
  const mode = (searchParams.get("mode") || "modify").toLowerCase();
  const initialCancelMode = mode === "cancel";

  const [restaurant, setRestaurant] = useState<RestaurantInfo | null>(null);
  const [reservation, setReservation] = useState<ReservationInfo | null>(null);
  const [areas, setAreas] = useState<PublicArea[]>([]);
  const [loadingAreas, setLoadingAreas] = useState(false);

  const [availability, setAvailability] = useState<AvailabilityResponse | null>(
    null,
  );
  const [loadingAvailability, setLoadingAvailability] = useState(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [alternatives, setAlternatives] = useState<string[]>([]);

  const [formName, setFormName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formDate, setFormDate] = useState("");
  const [formTime, setFormTime] = useState("");
  const [formPax, setFormPax] = useState(1);
  const [formAdults, setFormAdults] = useState("1");
  const [formChildren, setFormChildren] = useState("0");
  const [formAreaId, setFormAreaId] = useState("");
  const [formAreaLabel, setFormAreaLabel] = useState("");
  const [formSpecialRequests, setFormSpecialRequests] = useState("");
  const [formNotes, setFormNotes] = useState("");

  const [confirmCancelOpen, setConfirmCancelOpen] =
    useState(initialCancelMode);

  const visibleAreas = useMemo(() => areas.filter(isPublicArea), [areas]);

  const telHref = useMemo(() => {
    const v = restaurant?.phone ? phoneForTel(restaurant.phone) : "";
    return v ? `tel:${v}` : "";
  }, [restaurant?.phone]);

  const waHref = useMemo(() => {
    const digits = normalizePhoneForWhatsApp(restaurant?.phone || null);
    if (!digits || !reservation) return "";
    const msg = `Ciao ${restaurant?.name || slug}, sono ${safeOneLine(
      reservation.customer_name,
    )}. Ho una prenotazione per il ${formatDateItalian(
      reservation.date,
    )} alle ${reservation.time} per ${reservation.pax} persone. Vorrei essere ricontattato, grazie.`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
  }, [restaurant?.phone, restaurant?.name, reservation, slug]);

  const mailHref = useMemo(() => {
    const v = safeOneLine(restaurant?.email);
    return v ? `mailto:${v}` : "";
  }, [restaurant?.email]);

  const qrHref = useMemo(() => {
    return (
      safeOneLine(reservation?.qr_image_url) || safeOneLine(reservation?.qr_url)
    );
  }, [reservation?.qr_image_url, reservation?.qr_url]);

  const selectedSlot = useMemo(() => {
    if (!availability?.slots?.length || !formTime) return null;
    return availability.slots.find((s) => s.time === formTime) || null;
  }, [availability?.slots, formTime]);

  const currentReservationSlotKey = useMemo(() => {
    if (!reservation?.date || !reservation?.time) return "";
    return `${reservation.date}__${reservation.time}`;
  }, [reservation?.date, reservation?.time]);

  const editedSlotKey = useMemo(() => {
    if (!formDate || !formTime) return "";
    return `${formDate}__${formTime}`;
  }, [formDate, formTime]);

  const isSameSlotAsOriginal =
    currentReservationSlotKey &&
    editedSlotKey &&
    currentReservationSlotKey === editedSlotKey;

  const canUseSelectedSlot = useMemo(() => {
    if (!formDate || !formTime) return false;
    if (isSameSlotAsOriginal) return true;
    if (availability?.closed) return false;
    if (!selectedSlot) return false;
    return selectedSlot.remaining >= formPax;
  }, [
    formDate,
    formTime,
    formPax,
    isSameSlotAsOriginal,
    availability?.closed,
    selectedSlot,
  ]);

  async function loadAreas() {
    try {
      setLoadingAreas(true);
      const res = await fetch(
        `/api/public/areas?slug=${encodeURIComponent(slug)}`,
        { cache: "no-store" },
      );
      const json = (await readJsonSafe(res)) as PublicAreasResponse | null;
      if (!res.ok) throw new Error(json?.error || "Errore caricamento aree");
      setAreas(Array.isArray(json?.areas) ? json.areas : []);
    } catch (e) {
      console.error(e);
      setAreas([]);
    } finally {
      setLoadingAreas(false);
    }
  }

  async function loadAvailability(args?: { preserveTime?: boolean }) {
    try {
      if (!formDate) return;

      setLoadingAvailability(true);
      setAlternatives([]);

      const params = new URLSearchParams();
      params.set("slug", slug);
      params.set("date", formDate);
      if (formAreaId) params.set("area_id", formAreaId);

      const res = await fetch(`/api/public/availability?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await readJsonSafe(res)) as AvailabilityResponse | null;
      if (!res.ok) throw new Error(json?.error || "Errore disponibilità");

      setAvailability(json);

      if (!args?.preserveTime && formTime) {
        const stillExists = (json?.slots || []).some((s) => s.time === formTime);
        if (!stillExists && !isSameSlotAsOriginal) {
          setFormTime("");
        }
      }
    } catch (e: any) {
      console.error(e);
      setAvailability(null);
    } finally {
      setLoadingAvailability(false);
    }
  }

  async function loadReservation() {
    try {
      setLoading(true);
      setError("");
      setSuccess("");

      const res = await fetch(
        `/api/public/reservations/manage/${encodeURIComponent(
          token,
        )}?slug=${encodeURIComponent(slug)}`,
        { cache: "no-store" },
      );

      const json = (await readJsonSafe(res)) as LookupResponse | null;

      if (!res.ok || !json?.ok || !json.reservation || !json.restaurant) {
        throw new Error(json?.error || "Prenotazione non trovata");
      }

      setRestaurant(json.restaurant);
      setReservation(json.reservation);

      const adultsValue = Math.max(
        0,
        Number(json.reservation.guests_adults || json.reservation.pax || 1),
      );
      const childrenValue = Math.max(
        0,
        Number(json.reservation.guests_children || 0),
      );

      setFormName(json.reservation.customer_name || "");
      setFormPhone(json.reservation.phone || "");
      setFormEmail(json.reservation.email || "");
      setFormDate(json.reservation.date || "");
      setFormTime(json.reservation.time || "");
      setFormPax(Math.max(1, Number(json.reservation.pax || 1)));
      setFormAdults(String(adultsValue));
      setFormChildren(String(childrenValue));

      const areaRaw = safeOneLine(json.reservation.area);
      const areaDisplay = safeOneLine(json.reservation.area_display);
      setFormAreaId(areaRaw);
      setFormAreaLabel(areaDisplay || areaRaw || "");

      setFormSpecialRequests(json.reservation.special_requests || "");
      setFormNotes(json.reservation.notes || "");
      setLoadedOnce(true);
    } catch (e: any) {
      console.error(e);
      setError(e?.message || "Errore caricamento prenotazione");
    } finally {
      setLoading(false);
    }
  }

  function setGuests(nextAdults: number, nextChildren: number) {
    const safeAdults = Math.max(1, Math.trunc(nextAdults));
    const safeChildren = Math.max(0, Math.trunc(nextChildren));
    const total = safeAdults + safeChildren;

    setFormAdults(String(safeAdults));
    setFormChildren(String(safeChildren));
    setFormPax(Math.max(1, total));
    setError("");
    setSuccess("");
  }

  useEffect(() => {
    loadReservation();
    loadAreas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, token]);

  useEffect(() => {
    setConfirmCancelOpen(initialCancelMode);
  }, [initialCancelMode]);

  useEffect(() => {
    const adults = Math.max(1, parseGuestInput(formAdults, 1));
    const children = Math.max(0, parseGuestInput(formChildren, 0));
    const sum = adults + children;
    setFormPax(sum > 0 ? sum : 1);
  }, [formAdults, formChildren]);

  useEffect(() => {
    if (!visibleAreas.length) return;
    if (!formAreaId) return;

    const foundById = visibleAreas.find((a) => a.id === formAreaId);
    if (foundById) {
      setFormAreaLabel(foundById.name);
      return;
    }

    const foundByName = visibleAreas.find(
      (a) => a.name.trim().toLowerCase() === formAreaId.trim().toLowerCase(),
    );
    if (foundByName) {
      setFormAreaId(foundByName.id);
      setFormAreaLabel(foundByName.name);
    }
  }, [visibleAreas, formAreaId]);

  useEffect(() => {
    if (!loadedOnce || !formDate) return;
    void loadAvailability({ preserveTime: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadedOnce, formDate, formAreaId]);

  useEffect(() => {
    if (!loadedOnce || !formDate) return;
    void loadAvailability({ preserveTime: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formPax]);

  const statusLabel = useMemo(() => {
    const s = safeOneLine(reservation?.status).toLowerCase();
    if (s === "cancelled") return "Annullata";
    if (s === "pending") return "In attesa di conferma";
    if (s === "completed") return "Completata";
    if (s === "waiting_list") return "In lista d'attesa";
    return "Confermata";
  }, [reservation?.status]);

  const canModify = Boolean(
    reservation?.can_modify && reservation?.status !== "cancelled",
  );
  const canCancel = Boolean(
    reservation?.can_cancel && reservation?.status !== "cancelled",
  );

  const summaryOriginalDate = reservation
    ? formatDateItalian(reservation.date)
    : "—";
  const summaryEditedDate = formDate ? formatDateItalian(formDate) : "—";
  const summaryOriginalArea = displayAreaLabel(reservation);
  const summaryEditedArea = safeOneLine(formAreaLabel) || "Area da definire";

  const hasDateChanged = changed(reservation?.date, formDate);
  const hasTimeChanged = changed(reservation?.time, formTime);
  const hasPaxChanged =
    Number(reservation?.pax || 0) !== Number(formPax || 0) ||
    Number(reservation?.guests_adults || 0) !==
      Number(parseGuestInput(formAdults, 0)) ||
    Number(reservation?.guests_children || 0) !==
      Number(parseGuestInput(formChildren, 0));
  const hasAreaChanged =
    changed(reservation?.area_display, formAreaLabel) &&
    changed(reservation?.area, formAreaId);
  const hasRequestsChanged = changed(
    reservation?.special_requests,
    formSpecialRequests,
  );
  const hasNotesChanged = changed(reservation?.notes, formNotes);

  const hasPendingChanges =
    hasDateChanged ||
    hasTimeChanged ||
    hasPaxChanged ||
    hasAreaChanged ||
    hasRequestsChanged ||
    hasNotesChanged ||
    changed(reservation?.customer_name, formName) ||
    changed(reservation?.phone, formPhone) ||
    changed(reservation?.email, formEmail);

  const changedCount = [
    hasDateChanged,
    hasTimeChanged,
    hasPaxChanged,
    hasAreaChanged,
    hasRequestsChanged,
    hasNotesChanged,
    changed(reservation?.customer_name, formName),
    changed(reservation?.phone, formPhone),
    changed(reservation?.email, formEmail),
  ].filter(Boolean).length;

  async function handleUpdate() {
    try {
      if (!reservation) return;

      setSubmitting(true);
      setError("");
      setSuccess("");
      setAlternatives([]);

      if (!formName.trim() || !formPhone.trim() || !formDate || !formTime) {
        setError("Compila i dati essenziali prima di confermare la modifica.");
        return;
      }

      if (!canUseSelectedSlot) {
        setError(
          availability?.closed
            ? "Per questa data il locale risulta chiuso."
            : "L'orario selezionato non è più disponibile per il numero di ospiti indicato.",
        );
        return;
      }

      const areaPayload = formAreaId || formAreaLabel || null;

      const res = await fetch(
        `/api/public/reservations/manage/${encodeURIComponent(token)}/update`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slug,
            name: formName.trim(),
            phone: formPhone.trim(),
            email: formEmail.trim() || null,
            date: formDate,
            time: formTime,
            pax: formPax,
            guests_adults: Math.max(1, parseGuestInput(formAdults, 1)),
            guests_children: Math.max(0, parseGuestInput(formChildren, 0)),
            area: areaPayload,
            special_requests: formSpecialRequests.trim() || "",
            notes: formNotes.trim() || "",
          }),
        },
      );

      const json = (await readJsonSafe(res)) as UpdateResponse | null;
      if (!res.ok || !json?.ok) {
        const nextAlternatives = Array.isArray(json?.alternatives)
          ? json.alternatives
          : [];
        setAlternatives(nextAlternatives);

        throw new Error(
          json?.error || "Non sono riuscito ad aggiornare la prenotazione.",
        );
      }

      setSuccess(
        "Le modifiche sono state salvate correttamente. Ti aspettiamo con i nuovi dettagli.",
      );
      await loadReservation();
      await loadAvailability({ preserveTime: true });
    } catch (e: any) {
      console.error(e);
      setError(e?.message || "Errore aggiornamento prenotazione");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel() {
    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      const res = await fetch(
        `/api/public/reservations/manage/${encodeURIComponent(token)}/cancel`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug }),
        },
      );

      const json = await readJsonSafe(res);
      if (!res.ok || !(json as any)?.ok) {
        throw new Error(
          (json as any)?.error ||
            "Non sono riuscito ad annullare la prenotazione.",
        );
      }

      setSuccess(
        "La prenotazione è stata annullata correttamente. Se desideri, puoi contattare il locale per una nuova richiesta.",
      );
      setConfirmCancelOpen(false);
      await loadReservation();
    } catch (e: any) {
      console.error(e);
      setError(e?.message || "Errore annullo prenotazione");
    } finally {
      setSubmitting(false);
    }
  }

  const brandNameStyle: CSSProperties = {
    fontFamily:
      'ui-serif, "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif',
    letterSpacing: "-0.05em",
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#070b10] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent_34%),radial-gradient(circle_at_80%_20%,rgba(255,255,255,0.035),transparent_28%),linear-gradient(to_bottom,rgba(255,255,255,0.02),transparent_28%)]" />

      {confirmCancelOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-xl">
          <div className="relative w-full max-w-xl overflow-hidden rounded-[1.7rem] border border-white/10 bg-[#0c1118] shadow-[0_28px_90px_rgba(0,0,0,0.55)]">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-rose-300 via-amber-300 to-rose-300" />

            <button
              type="button"
              onClick={() => setConfirmCancelOpen(false)}
              className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-white/80 transition duration-200 hover:bg-white/[0.08]"
              aria-label="Chiudi"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="p-5 sm:p-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-rose-200/15 bg-rose-300/[0.08] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-100">
                <Trash2 className="h-3.5 w-3.5" />
                Annullamento prenotazione
              </div>

              <h2 className="mt-4 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Vuoi confermare l’annullamento?
              </h2>

              <p className="mt-2 text-sm leading-6 text-white/58">
                La tua prenotazione verrà rimossa. Se cambi idea o desideri
                riprogrammare la visita, potrai sempre contattare direttamente il
                locale.
              </p>

              <div className="mt-5 rounded-[1.05rem] border border-white/10 bg-white/[0.035] p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                      Data
                    </div>
                    <div className="mt-1 text-sm font-semibold text-white">
                      {reservation ? formatDateItalian(reservation.date) : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                      Orario
                    </div>
                    <div className="mt-1 text-sm font-semibold text-white">
                      {reservation?.time || "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                      Ospiti
                    </div>
                    <div className="mt-1 text-sm font-semibold text-white">
                      {reservation?.pax || "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                      Area
                    </div>
                    <div className="mt-1 text-sm font-semibold text-white">
                      {displayAreaLabel(reservation)}
                    </div>
                  </div>
                </div>
              </div>

              {(waHref || telHref) && reservation?.status !== "cancelled" ? (
                <div className="mt-4 rounded-[1.05rem] border border-white/10 bg-white/[0.03] p-4 text-sm text-white/70">
                  In caso di necessità, puoi anche avvisare il locale
                  direttamente prima di procedere.
                  <div className="mt-3 flex flex-wrap gap-2">
                    {waHref ? (
                      <UtilityButton href={waHref} tone="whatsapp">
                        <span className="inline-flex items-center gap-2">
                          <MessageCircle className="h-3.5 w-3.5" />
                          Scrivi su WhatsApp
                        </span>
                      </UtilityButton>
                    ) : null}
                    {telHref ? (
                      <UtilityButton href={telHref}>
                        Chiama il locale
                      </UtilityButton>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <PremiumActionButton
                  tone="secondary"
                  onClick={() => setConfirmCancelOpen(false)}
                  disabled={false}
                  minWidthClass=""
                >
                  Mantieni prenotazione
                </PremiumActionButton>

                <PremiumActionButton
                  tone="danger"
                  onClick={handleCancel}
                  disabled={submitting}
                  minWidthClass=""
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Annullamento in corso...
                    </>
                  ) : (
                    <>
                      Conferma annullamento
                      <ChevronRight className="h-4 w-4" />
                    </>
                  )}
                </PremiumActionButton>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <header className="relative z-10 border-b border-white/8 bg-[#070b10]/96 backdrop-blur">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between px-4 py-3 sm:px-6">
          <WepaxWordmark compact />
          <div className="text-[10px] uppercase tracking-[0.20em] text-white/26">
            Gestione prenotazione
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-[1180px] px-4 pb-16 pt-6 sm:px-6 sm:pb-20 sm:pt-7">
        <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-[#0b1017] shadow-[0_34px_90px_rgba(0,0,0,0.3)]">
          <div className="relative overflow-hidden px-5 py-9 sm:px-8 sm:py-12 lg:px-12 lg:py-14">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_14%_16%,rgba(255,255,255,0.08),transparent_26%),radial-gradient(circle_at_82%_14%,rgba(255,255,255,0.05),transparent_24%),linear-gradient(135deg,rgba(255,255,255,0.03),transparent_35%)]" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/10" />
            <div className="pointer-events-none absolute left-0 top-0 h-full w-[1px] bg-white/[0.03]" />

            <div className="relative grid gap-9 lg:grid-cols-[minmax(0,1.28fr)_390px] lg:items-end">
              <div className="text-center lg:text-left">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/62">
                  <Sparkles className="h-3.5 w-3.5" />
                  Area riservata cliente
                </div>

                <div className="mt-6 text-[11px] font-semibold uppercase tracking-[0.3em] text-white/34">
                  Prenotazione privata
                </div>

                {restaurant?.logo_url ? (
                  <div className="relative mx-auto mt-5 h-[126px] w-full max-w-[560px] overflow-hidden lg:mx-0 lg:h-[168px]">
                    <Image
                      src={restaurant.logo_url}
                      alt={`${restaurant.name} logo`}
                      fill
                      sizes="(max-width: 1024px) 90vw, 560px"
                      className="object-contain object-center lg:object-left"
                      priority
                      unoptimized
                    />
                  </div>
                ) : (
                  <h1
                    className="mt-5 text-[2.85rem] font-semibold leading-[0.88] text-white sm:text-[3.95rem] lg:text-[4.8rem]"
                    style={brandNameStyle}
                  >
                    {restaurant?.name || slug}
                  </h1>
                )}

                <div className="mx-auto mt-6 h-px w-20 bg-white/12 lg:mx-0" />

                <p className="mx-auto mt-6 max-w-[740px] text-[15px] leading-8 text-white/58 sm:text-[16px] lg:mx-0 lg:max-w-[760px] lg:text-[16px]">
                  In questo spazio puoi rivedere i dettagli della tua visita,
                  aggiornarli con calma oppure contattare direttamente il locale
                  per ricevere supporto in modo semplice e riservato.
                </p>

                <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5 lg:justify-start">
                  {reservation ? (
                    <>
                      <span className="inline-flex rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-white/84 transition duration-200 hover:bg-white/[0.08]">
                        Stato: {statusLabel}
                      </span>
                      <span className="inline-flex rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-white/84 transition duration-200 hover:bg-white/[0.08]">
                        {formatDateItalian(reservation.date)} • {reservation.time}
                      </span>
                      <span className="inline-flex rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-white/84 transition duration-200 hover:bg-white/[0.08]">
                        {reservation.pax} ospiti
                      </span>
                    </>
                  ) : null}
                </div>

                <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5 lg:justify-start">
                  {waHref ? (
                    <UtilityButton href={waHref} tone="whatsapp">
                      <span className="inline-flex items-center gap-2">
                        <MessageCircle className="h-3.5 w-3.5" />
                        Contatta il locale
                      </span>
                    </UtilityButton>
                  ) : null}
                  {telHref ? (
                    <UtilityButton href={telHref}>Chiama subito</UtilityButton>
                  ) : null}
                </div>
              </div>

              <div className="relative rounded-[1.55rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.065),rgba(255,255,255,0.03))] p-4 shadow-[0_22px_64px_rgba(0,0,0,0.22)] backdrop-blur-sm sm:p-5">
                <div className="absolute inset-x-6 top-0 h-px bg-white/10" />

                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/42">
                  Concierge della prenotazione
                </div>

                <div className="mt-2 text-xl font-semibold tracking-tight text-white">
                  Il tuo riepilogo essenziale
                </div>

                <p className="mt-2 text-sm leading-6 text-white/56">
                  Tutto quello che ti serve, raccolto in un colpo d’occhio.
                </p>

                <div className="mt-5 grid gap-3">
                  <SummaryCard
                    compact
                    icon={<CalendarDays className="h-4 w-4" />}
                    label="Data"
                    value={reservation ? formatDateItalian(reservation.date) : "—"}
                  />
                  <SummaryCard
                    compact
                    icon={<Clock3 className="h-4 w-4" />}
                    label="Orario"
                    value={reservation?.time || "—"}
                  />
                  <SummaryCard
                    compact
                    icon={<UserRound className="h-4 w-4" />}
                    label="Ospiti"
                    value={reservation ? String(reservation.pax || "—") : "—"}
                  />
                  <SummaryCard
                    compact
                    icon={<MapPin className="h-4 w-4" />}
                    label="Area"
                    value={displayAreaLabel(reservation)}
                  />
                </div>

                <div className="mt-4 rounded-[1.05rem] border border-white/10 bg-black/18 p-4 text-sm leading-6 text-white/60">
                  Questo link è personale e pensato per aiutarti a gestire la tua
                  prenotazione in autonomia, con la stessa chiarezza che ti
                  aspetti all’accoglienza.
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {waHref ? (
                    <UtilityButton href={waHref} tone="whatsapp">
                      <span className="inline-flex items-center gap-2">
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </span>
                    </UtilityButton>
                  ) : null}
                  {telHref ? (
                    <UtilityButton href={telHref}>Chiama</UtilityButton>
                  ) : null}
                  {qrHref ? (
                    <UtilityButton href={qrHref}>Apri QR</UtilityButton>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </section>

        {loading ? (
          <section className="mt-6">
            <div className={cn(panelClass(), "p-6")}>
              <FeedbackBanner kind="info">
                <div className="flex items-center gap-3 text-white/82">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Sto recuperando i dettagli della tua prenotazione.</span>
                </div>
              </FeedbackBanner>
            </div>
          </section>
        ) : error && !loadedOnce ? (
          <section className="mt-6">
            <div className={cn(panelClass(), "p-6")}>
              <FeedbackBanner kind="error">
                <div>
                  <div className="font-semibold">
                    Link non valido o non più disponibile
                  </div>
                  <div className="mt-1 text-rose-100/80">{error}</div>
                </div>
              </FeedbackBanner>
            </div>
          </section>
        ) : reservation ? (
          <>
            {error ? (
              <section className="mt-6">
                <FeedbackBanner kind="error">{error}</FeedbackBanner>
              </section>
            ) : null}

            {alternatives.length > 0 ? (
              <section className="mt-6">
                <FeedbackBanner kind="warning">
                  <div>
                    <div className="font-semibold">
                      L’orario scelto non è più disponibile.
                    </div>
                    <div className="mt-1 text-amber-50/80">
                      Puoi valutare questi orari alternativi.
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {alternatives.map((alt) => (
                        <button
                          key={alt}
                          type="button"
                          onClick={() => {
                            setFormTime(alt);
                            setError("");
                          }}
                          className="inline-flex h-9 items-center justify-center rounded-full border border-amber-200/20 bg-white/10 px-3.5 text-xs font-semibold text-white transition duration-200 hover:-translate-y-[1px] hover:bg-white/15"
                        >
                          {alt}
                        </button>
                      ))}
                    </div>
                  </div>
                </FeedbackBanner>
              </section>
            ) : null}

            {success ? (
              <section className="mt-6">
                <FeedbackBanner kind="success">{success}</FeedbackBanner>
              </section>
            ) : null}

            <section className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.34fr)_400px]">
              <div className={cn(panelClass(), "p-5 sm:p-6")}>
                <div className="flex flex-col gap-5 border-b border-white/10 pb-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/42">
                        Gestione prenotazione
                      </div>
                      <h2 className="mt-2 text-[1.65rem] font-semibold tracking-tight text-white sm:text-[1.85rem]">
                        {canModify
                          ? "Aggiorna i dettagli della tua visita"
                          : "Prenotazione non più modificabile"}
                      </h2>
                      <p className="mt-2 max-w-2xl text-sm leading-7 text-white/56">
                        {canModify
                          ? "Puoi modificare i dati essenziali, verificare la disponibilità e confermare tutto in autonomia."
                          : "Questa prenotazione risulta già annullata oppure non è più disponibile alla modifica."}
                      </p>
                    </div>

                    <div className="inline-flex w-fit rounded-full border border-white/10 bg-black/18 px-4 py-2 text-xs font-semibold text-white/78">
                      {statusLabel}
                    </div>
                  </div>

                  {hasPendingChanges ? (
                    <div className="rounded-[1.1rem] border border-amber-200/15 bg-amber-300/[0.08] p-4">
                      <div className="flex flex-wrap items-center gap-2 text-sm text-amber-50">
                        <Sparkles className="h-4 w-4" />
                        <span className="font-semibold">
                          Hai {changedCount} modifica
                          {changedCount > 1 ? "he" : ""} pronta
                          {changedCount > 1 ? "e" : ""} da salvare.
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        {hasDateChanged ? (
                          <ChangePill
                            label="Data"
                            before={summaryOriginalDate}
                            after={summaryEditedDate}
                          />
                        ) : null}
                        {hasTimeChanged ? (
                          <ChangePill
                            label="Orario"
                            before={reservation.time || "—"}
                            after={formTime || "—"}
                          />
                        ) : null}
                        {hasPaxChanged ? (
                          <ChangePill
                            label="Ospiti"
                            before={String(reservation.pax || "—")}
                            after={String(formPax || "—")}
                          />
                        ) : null}
                        {hasAreaChanged ? (
                          <ChangePill
                            label="Area"
                            before={summaryOriginalArea}
                            after={summaryEditedArea}
                          />
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-[1.1rem] border border-white/10 bg-white/[0.03] p-4 text-sm leading-6 text-white/62">
                      Nessuna modifica in sospeso. Puoi aggiornare i dettagli qui
                      sotto quando vuoi.
                    </div>
                  )}
                </div>

                <div className="mt-7 grid gap-4 md:grid-cols-2">
                  <div>
                    <label className={labelClass()}>Nome e cognome</label>
                    <div className="relative">
                      <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/34" />
                      <input
                        value={formName}
                        onChange={(e) => setFormName(e.target.value)}
                        className={cn(inputClass(), "pl-10")}
                        disabled={!canModify || submitting}
                        placeholder="Mario Rossi"
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelClass()}>Telefono</label>
                    <div className="relative">
                      <PhoneCall className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/34" />
                      <input
                        value={formPhone}
                        onChange={(e) => setFormPhone(e.target.value)}
                        className={cn(inputClass(), "pl-10")}
                        disabled={!canModify || submitting}
                        placeholder="+39 333 111 2222"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className={labelClass()}>Email</label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/34" />
                      <input
                        value={formEmail}
                        onChange={(e) => setFormEmail(e.target.value)}
                        className={cn(inputClass(), "pl-10")}
                        disabled={!canModify || submitting}
                        placeholder="mario@mail.com"
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelClass()}>Data</label>
                    <div className="relative">
                      <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/34" />
                      <input
                        type="date"
                        value={formDate}
                        onChange={(e) => setFormDate(e.target.value)}
                        className={cn(inputClass(), "pl-10")}
                        disabled={!canModify || submitting}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelClass()}>Orario</label>
                    {loadingAvailability ? (
                      <div className="flex h-12 items-center gap-2 rounded-[0.95rem] border border-white/10 bg-white/[0.035] px-3.5 text-sm text-white/52">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Verifica disponibilità in corso...
                      </div>
                    ) : availability?.closed && !isSameSlotAsOriginal ? (
                      <div className="flex h-12 items-center rounded-[0.95rem] border border-orange-300/[0.12] bg-orange-300/[0.08] px-3.5 text-sm text-orange-100/90">
                        Il locale risulta chiuso per questa data
                      </div>
                    ) : (
                      <select
                        value={formTime}
                        onChange={(e) => {
                          setFormTime(e.target.value);
                          setError("");
                          setAlternatives([]);
                        }}
                        className={selectClass()}
                        disabled={!canModify || submitting}
                      >
                        <option value="">Seleziona orario</option>
                        {isSameSlotAsOriginal && reservation?.time ? (
                          <option value={reservation.time}>
                            {reservation.time} · orario attuale
                          </option>
                        ) : null}
                        {(availability?.slots || []).map((slot) => {
                          const disabled = slot.remaining < formPax;
                          return (
                            <option
                              key={slot.time}
                              value={slot.time}
                              disabled={disabled}
                            >
                              {slot.time} ·{" "}
                              {slot.remaining > 0
                                ? `${slot.remaining}/${slot.capacity} posti disponibili`
                                : "Completo"}
                            </option>
                          );
                        })}
                      </select>
                    )}
                  </div>

                  <GuestStepper
                    label="Adulti"
                    value={formAdults}
                    min={1}
                    onDecrease={() =>
                      setGuests(
                        Math.max(1, parseGuestInput(formAdults, 1) - 1),
                        parseGuestInput(formChildren, 0),
                      )
                    }
                    onIncrease={() =>
                      setGuests(
                        parseGuestInput(formAdults, 1) + 1,
                        parseGuestInput(formChildren, 0),
                      )
                    }
                    onChange={(value) => setFormAdults(value)}
                    onBlur={() =>
                      setGuests(
                        Math.max(1, parseGuestInput(formAdults, 1)),
                        Math.max(0, parseGuestInput(formChildren, 0)),
                      )
                    }
                    disabled={!canModify || submitting}
                  />

                  <GuestStepper
                    label="Bambini"
                    value={formChildren}
                    min={0}
                    onDecrease={() =>
                      setGuests(
                        parseGuestInput(formAdults, 1),
                        Math.max(0, parseGuestInput(formChildren, 0) - 1),
                      )
                    }
                    onIncrease={() =>
                      setGuests(
                        parseGuestInput(formAdults, 1),
                        parseGuestInput(formChildren, 0) + 1,
                      )
                    }
                    onChange={(value) => setFormChildren(value)}
                    onBlur={() =>
                      setGuests(
                        Math.max(1, parseGuestInput(formAdults, 1)),
                        Math.max(0, parseGuestInput(formChildren, 0)),
                      )
                    }
                    disabled={!canModify || submitting}
                  />

                  <div>
                    <label className={labelClass()}>Totale ospiti</label>
                    <div className="flex h-12 items-center justify-between rounded-[1rem] border border-white/10 bg-white/[0.035] px-4 text-sm font-semibold text-white/92 transition duration-200 hover:bg-white/[0.045]">
                      <span>Conferma finale</span>
                      <span className="inline-flex min-w-[36px] items-center justify-center rounded-full bg-white/[0.06] px-3 py-1 text-sm text-white">
                        {formPax}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className={labelClass()}>Area preferita</label>
                    {loadingAreas ? (
                      <div className="flex h-12 items-center gap-2 rounded-[0.95rem] border border-white/10 bg-white/[0.035] px-3.5 text-sm text-white/52">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Caricamento aree...
                      </div>
                    ) : visibleAreas.length > 0 ? (
                      <select
                        value={formAreaId}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          setFormAreaId(nextId);
                          const found = visibleAreas.find((a) => a.id === nextId);
                          setFormAreaLabel(found?.name || "");
                          setError("");
                          setAlternatives([]);
                        }}
                        className={selectClass()}
                        disabled={!canModify || submitting}
                      >
                        <option value="">Seleziona area</option>
                        {visibleAreas.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        value={formAreaLabel}
                        onChange={(e) => {
                          setFormAreaLabel(e.target.value);
                          setFormAreaId("");
                        }}
                        className={inputClass()}
                        disabled={!canModify || submitting}
                        placeholder="Area preferita"
                      />
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label className={labelClass()}>Richieste speciali</label>
                    <textarea
                      value={formSpecialRequests}
                      onChange={(e) => setFormSpecialRequests(e.target.value)}
                      rows={4}
                      className={textareaClass()}
                      disabled={!canModify || submitting}
                      placeholder="Allergie, esigenze particolari, preferenze di servizio..."
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className={labelClass()}>Messaggio per il locale</label>
                    <textarea
                      value={formNotes}
                      onChange={(e) => setFormNotes(e.target.value)}
                      rows={3}
                      className={textareaClass()}
                      disabled={!canModify || submitting}
                      placeholder="Se vuoi, puoi aggiungere una nota utile per l'accoglienza."
                    />
                  </div>
                </div>

                {!isSameSlotAsOriginal && selectedSlot ? (
                  <div className="mt-5 rounded-[1rem] border border-white/10 bg-white/[0.03] p-4 text-sm text-white/72">
                    <div className="font-semibold text-white">
                      Disponibilità per l’orario selezionato
                    </div>
                    <div className="mt-1">
                      {selectedSlot.time}: {selectedSlot.remaining}/
                      {selectedSlot.capacity} posti disponibili
                    </div>
                  </div>
                ) : null}

                <div className="mt-7 border-t border-white/10 pt-6">
                  <div className="mb-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/38">
                    Azioni finali
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                    <PremiumActionButton
                      tone="primary"
                      onClick={handleUpdate}
                      disabled={!canModify || submitting || !canUseSelectedSlot}
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Salvataggio in corso...
                        </>
                      ) : (
                        <>
                          Conferma modifiche
                          <ChevronRight className="h-4 w-4" />
                        </>
                      )}
                    </PremiumActionButton>

                    <PremiumActionButton
                      tone="danger"
                      onClick={() => setConfirmCancelOpen(true)}
                      disabled={!canCancel || submitting}
                    >
                      <Trash2 className="h-4 w-4" />
                      Annulla prenotazione
                    </PremiumActionButton>

                    <PremiumActionButton
                      tone="secondary"
                      onClick={async () => {
                        await loadReservation();
                        await loadAvailability({ preserveTime: true });
                      }}
                      disabled={submitting}
                      minWidthClass="sm:min-w-[170px]"
                    >
                      <RefreshCw className="h-4 w-4" />
                      Aggiorna dati
                    </PremiumActionButton>
                  </div>

                  <p className="mt-3 text-xs leading-6 text-white/42">
                    Controlla il riepilogo qui accanto prima di confermare le
                    modifiche.
                  </p>
                </div>
              </div>

              <div className="space-y-5">
                <div className={cn(panelClass(), "p-5 sm:p-5")}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/42">
                      Riepilogo attuale
                    </div>
                    {hasPendingChanges ? (
                      <div className="rounded-full border border-amber-200/15 bg-amber-300/[0.08] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-50">
                        Modifiche non salvate
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-5 grid gap-3">
                    <SummaryCard
                      compact
                      icon={<CalendarDays className="h-4 w-4" />}
                      label="Data"
                      value={formatDateItalian(reservation.date)}
                      highlight={hasDateChanged}
                    />
                    <SummaryCard
                      compact
                      icon={<Clock3 className="h-4 w-4" />}
                      label="Orario"
                      value={reservation.time || "—"}
                      highlight={hasTimeChanged}
                    />
                    <SummaryCard
                      compact
                      icon={<UserRound className="h-4 w-4" />}
                      label="Ospiti"
                      value={String(reservation.pax || "—")}
                      highlight={hasPaxChanged}
                    />
                    <SummaryCard
                      compact
                      icon={<MapPin className="h-4 w-4" />}
                      label="Area"
                      value={displayAreaLabel(reservation)}
                      highlight={hasAreaChanged}
                    />
                  </div>
                </div>

                {hasPendingChanges ? (
                  <div className={cn(panelClass(), "p-5 sm:p-5")}>
                    <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/42">
                      Prima e dopo il salvataggio
                    </div>

                    <div className="mt-5 space-y-4">
                      <div>
                        <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/34">
                          Adesso
                        </div>
                        <div className="grid gap-3">
                          <CompareCard
                            title="Data"
                            icon={<CalendarDays className="h-4 w-4" />}
                            value={summaryOriginalDate}
                          />
                          <CompareCard
                            title="Orario"
                            icon={<Clock3 className="h-4 w-4" />}
                            value={reservation.time || "—"}
                          />
                          <CompareCard
                            title="Ospiti"
                            icon={<UserRound className="h-4 w-4" />}
                            value={String(reservation.pax || "—")}
                          />
                          <CompareCard
                            title="Area"
                            icon={<MapPin className="h-4 w-4" />}
                            value={summaryOriginalArea}
                          />
                        </div>
                      </div>

                      <div className="flex justify-center">
                        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/58">
                          Dopo conferma
                          <ArrowRight className="h-3.5 w-3.5" />
                        </div>
                      </div>

                      <div>
                        <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-50/70">
                          Nuovo riepilogo
                        </div>
                        <div className="grid gap-3">
                          <CompareCard
                            tone="highlight"
                            title="Data"
                            icon={<CalendarDays className="h-4 w-4" />}
                            value={summaryEditedDate}
                          />
                          <CompareCard
                            tone="highlight"
                            title="Orario"
                            icon={<Clock3 className="h-4 w-4" />}
                            value={formTime || "—"}
                          />
                          <CompareCard
                            tone="highlight"
                            title="Ospiti"
                            icon={<UserRound className="h-4 w-4" />}
                            value={String(formPax || "—")}
                          />
                          <CompareCard
                            tone="highlight"
                            title="Area"
                            icon={<MapPin className="h-4 w-4" />}
                            value={summaryEditedArea}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}

                <div className={cn(panelClass(), "p-5 sm:p-5")}>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/42">
                    Contatti e strumenti utili
                  </div>

                  <p className="mt-3 text-sm leading-7 text-white/58">
                    Se preferisci, puoi contattare il locale direttamente per
                    chiarire una modifica o ricevere assistenza.
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {qrHref ? (
                      <UtilityButton href={qrHref}>Apri QR check-in</UtilityButton>
                    ) : null}
                    {waHref ? (
                      <UtilityButton href={waHref} tone="whatsapp">
                        <span className="inline-flex items-center gap-2">
                          <MessageCircle className="h-3.5 w-3.5" />
                          Scrivi su WhatsApp
                        </span>
                      </UtilityButton>
                    ) : null}
                    {telHref ? (
                      <UtilityButton href={telHref}>Chiama il locale</UtilityButton>
                    ) : null}
                    {mailHref ? (
                      <UtilityButton href={mailHref}>Invia una email</UtilityButton>
                    ) : null}
                  </div>

                  {reservation.status === "cancelled" ? (
                    <div className="mt-4">
                      <FeedbackBanner kind="error">
                        Questa prenotazione risulta già annullata.
                      </FeedbackBanner>
                    </div>
                  ) : (
                    <div className="mt-4">
                      <FeedbackBanner kind="success">
                        Questo link è personale e ti consente di gestire la tua
                        prenotazione in modo riservato.
                      </FeedbackBanner>
                    </div>
                  )}
                </div>

                {qrHref ? (
                  <div className={cn(panelClass(), "overflow-hidden p-5 sm:p-5")}>
                    <div className="relative">
                      <div className="absolute inset-x-0 top-0 h-px bg-white/10" />
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/42">
                          QR check-in
                        </div>
                        <div className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/54">
                          Accesso rapido
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 text-xl font-semibold tracking-tight text-white">
                      Tienilo pronto per l’arrivo
                    </div>

                    <p className="mt-2 text-sm leading-7 text-white/58">
                      Puoi mostrarlo all’ingresso oppure aprirlo velocemente dal
                      tuo telefono. È il modo più semplice per rendere
                      l’accoglienza ancora più scorrevole.
                    </p>

                    <div className="mt-5 rounded-[1.2rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.02))] p-4">
                      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-center">
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/34">
                            Check-in prenotazione
                          </div>
                          <div className="mt-2 text-lg font-semibold text-white">
                            Presentalo al personale
                          </div>
                          <p className="mt-2 text-sm leading-6 text-white/56">
                            Il codice è collegato alla tua prenotazione e aiuta il
                            locale a riconoscerti più rapidamente al tuo arrivo.
                          </p>

                          <div className="mt-4 flex flex-wrap gap-2">
                            <UtilityButton href={qrHref}>Apri QR</UtilityButton>
                            {waHref ? (
                              <UtilityButton href={waHref} tone="whatsapp">
                                <span className="inline-flex items-center gap-2">
                                  <MessageCircle className="h-3.5 w-3.5" />
                                  Contatta il locale
                                </span>
                              </UtilityButton>
                            ) : null}
                          </div>
                        </div>

                        {reservation.qr_image_url ? (
                          <div className="text-center">
                            <div className="relative mx-auto h-[214px] w-[214px] overflow-hidden rounded-[1.35rem] border border-white/10 bg-white p-3 shadow-[0_20px_44px_rgba(0,0,0,0.24)] transition duration-300 hover:-translate-y-[2px]">
                              <div className="pointer-events-none absolute inset-[10px] rounded-[1rem] border border-black/5" />
                              <Image
                                src={reservation.qr_image_url}
                                alt="QR check-in"
                                fill
                                sizes="214px"
                                className="object-contain p-4"
                                unoptimized
                              />
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </section>
          </>
        ) : null}
      </main>

      <footer className="relative z-10 border-t border-white/8 bg-[#070b10]">
        <div className="mx-auto flex max-w-[1160px] items-center justify-between px-4 py-5 sm:px-6">
          <div className="text-[10px] uppercase tracking-[0.20em] text-white/26">
            {new Date().getFullYear()}
          </div>
          <div className="text-[10px] uppercase tracking-[0.20em] text-white/26">
            Powered by WEPAX
          </div>
        </div>
      </footer>
    </div>
  );
}