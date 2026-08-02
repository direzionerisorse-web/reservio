"use client";

import type { ReactNode } from "react";

import { useEffect, useMemo } from "react";
import {
  X,
  Phone,
  Mail,
  Calendar,
  Clock,
  Users,
  MapPin,
  BadgeCheck,
  Hash,
} from "lucide-react";

type ReservationStatus =
  | "confirmed"
  | "pending"
  | "arriving"
  | "completed"
  | "cancelled"
  | "waiting_list";

interface Reservation {
  id: string;
  name: string;
  phone: string;
  email?: string;
  date: string;
  time: string;
  guests_adults?: number;
  guests_children?: number;
  pax: number;
  area?: string;
  status: ReservationStatus;
  special_requests?: string;
}

interface ReservationDetailModalProps {
  isOpen: boolean;
  reservation: Reservation;
  onClose: () => void;
}

const statusMap: Record<
  ReservationStatus,
  { label: string; pill: string; dot: string }
> = {
  confirmed: {
    label: "Confermata",
    pill: "bg-emerald-500/12 border-emerald-500/22 text-emerald-200",
    dot: "bg-emerald-400",
  },
  pending: {
    label: "In Attesa",
    pill: "bg-amber-500/12 border-amber-500/22 text-amber-200",
    dot: "bg-amber-400",
  },
  arriving: {
    label: "Arrivata",
    pill: "bg-cyan-500/12 border-cyan-500/22 text-cyan-200",
    dot: "bg-cyan-400",
  },
  completed: {
    label: "Completata",
    pill: "bg-sky-500/12 border-sky-500/22 text-sky-200",
    dot: "bg-sky-400",
  },
  cancelled: {
    label: "Annullata",
    pill: "bg-red-500/12 border-red-500/22 text-red-200",
    dot: "bg-red-400",
  },
  waiting_list: {
    label: "Lista Attesa",
    pill: "bg-neutral-500/12 border-neutral-500/22 text-neutral-200",
    dot: "bg-neutral-300",
  },
};

function parseIsoDateAsLocal(iso: string) {
  const s = String(iso || "").trim();
  if (!s) return new Date();
  if (s.includes("T")) return new Date(s);
  return new Date(`${s}T00:00:00`);
}

function isUuidLike(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    v,
  );
}

function hhmm(v: any): string {
  const s = String(v || "").trim();
  if (!s) return "";
  return s.length >= 5 ? s.slice(0, 5) : s;
}

function Field({
  icon,
  label,
  value,
  title,
}: {
  icon: ReactNode;
  label: string;
  value?: string | null;
  title?: string;
}) {
  if (!value) return null;
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4 hover:bg-white/7 transition-colors">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-white/5 border border-white/10 text-neutral-200">
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-xs text-neutral-400">{label}</p>
          <p
            className="text-sm font-semibold text-white break-words"
            title={title}
          >
            {value}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function ReservationDetailModal({
  isOpen,
  reservation,
  onClose,
}: ReservationDetailModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const statusCfg =
    statusMap[reservation?.status ?? "pending"] ?? statusMap.pending;

  const dayLabel = useMemo(() => {
    const iso = reservation?.date;
    if (!iso) return "";
    const d = parseIsoDateAsLocal(iso);
    return d.toLocaleDateString("it-IT", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  }, [reservation?.date]);

  const areaUi = useMemo(() => {
    const a = (reservation?.area || "").trim();
    if (!a) return null;
    if (isUuidLike(a)) {
      const short = `${a.slice(0, 8)}…${a.slice(-4)}`;
      return { text: short, title: a };
    }
    return { text: a, title: a };
  }, [reservation?.area]);

  const paxLabel = useMemo(() => {
    const adults = reservation?.guests_adults ?? 0;
    const kids = reservation?.guests_children ?? 0;
    const pax = reservation?.pax ?? adults + kids;
    return `${pax} (${adults}a + ${kids}b)`;
  }, [
    reservation?.pax,
    reservation?.guests_adults,
    reservation?.guests_children,
  ]);

  const modalTitleId = "reservation-detail-title";

  // Importante: i React Hooks devono essere sempre chiamati nello stesso ordine.
  // Quindi facciamo l'early-return SOLO dopo tutti gli hooks.
  if (!isOpen || !reservation) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/55 backdrop-blur-md"
      onMouseDown={(e) => {
        if (e.currentTarget === e.target) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={modalTitleId}
    >
      <div
        className="relative w-full max-w-lg overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-neutral-950 via-slate-950 to-neutral-950 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* glow */}
        <div className="pointer-events-none absolute inset-0 opacity-70">
          <div className="absolute -top-32 -left-32 h-[360px] w-[360px] rounded-full bg-emerald-500/10 blur-3xl" />
          <div className="absolute -bottom-40 -right-40 h-[420px] w-[420px] rounded-full bg-sky-500/10 blur-3xl" />
        </div>

        {/* header */}
        <div className="relative px-6 py-5 border-b border-white/10 bg-white/5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2
                id={modalTitleId}
                className="text-xl font-extrabold text-white"
              >
                Dettagli prenotazione
              </h2>
              <p className="text-xs text-neutral-400 mt-1">
                Cliente, orario, pax e stato.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-semibold ${statusCfg.pill}`}
                title="Stato prenotazione"
              >
                <span className={`h-2 w-2 rounded-full ${statusCfg.dot}`} />
                {statusCfg.label}
              </span>

              <button
                onClick={onClose}
                className="p-2 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 transition-colors"
                aria-label="Chiudi"
              >
                <X className="w-5 h-5 text-neutral-300" />
              </button>
            </div>
          </div>
        </div>

        {/* body */}
        <div className="relative p-6 space-y-4">
          <div className="rounded-2xl border border-white/10 bg-neutral-950/30 p-5">
            <p className="text-xs text-neutral-400">Cliente</p>
            <p className="text-lg font-extrabold text-white mt-1 break-words">
              {reservation.name}
            </p>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field
                icon={<Phone className="w-4 h-4" />}
                label="Telefono"
                value={reservation.phone}
              />
              <Field
                icon={<Mail className="w-4 h-4" />}
                label="Email"
                value={reservation.email || ""}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field
              icon={<Calendar className="w-4 h-4" />}
              label="Data"
              value={dayLabel}
            />
            <Field
              icon={<Clock className="w-4 h-4" />}
              label="Orario"
              value={hhmm(reservation.time)}
            />
            <Field
              icon={<Users className="w-4 h-4" />}
              label="Persone"
              value={paxLabel}
            />
            <Field
              icon={<MapPin className="w-4 h-4" />}
              label="Area"
              value={areaUi?.text || ""}
              title={areaUi?.title}
            />
          </div>

          {reservation.special_requests ? (
            <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-secondary-600/10 to-transparent p-5">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-white/5 border border-white/10 text-secondary-200">
                  <BadgeCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-neutral-400">Note speciali</p>
                  <p className="text-sm text-secondary-100 font-semibold mt-1 break-words">
                    {reservation.special_requests}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center gap-2">
              <Hash className="w-4 h-4 text-neutral-400" />
              <p className="text-xs text-neutral-500">ID</p>
            </div>
            <p className="mt-2 text-xs font-mono text-neutral-200 break-all">
              {reservation.id}
            </p>
          </div>
        </div>

        {/* footer */}
        <div className="relative px-6 py-5 border-t border-white/10 bg-white/5">
          <button
            onClick={onClose}
            className="w-full px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold transition-all"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}
