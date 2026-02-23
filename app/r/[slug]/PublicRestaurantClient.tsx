// app/r/[slug]/PublicRestaurantClient.tsx

"use client";

import type { CSSProperties } from "react";
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";

import {
  CalendarDays,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  PhoneCall,
  Mail,
  MapPin,
  Users,
  Plus,
  Minus,
  MessageCircle,
  X,
  Building2,
  Map,
  Sparkles,
} from "lucide-react";

type Lang = "it" | "en" | "es" | "fr" | "de" | "pt-BR";

const LANGS: { key: Lang; label: string; flag: string }[] = [
  { key: "it", label: "Italiano", flag: "🇮🇹" },
  { key: "en", label: "English", flag: "🇬🇧" },
  { key: "es", label: "Español", flag: "🇪🇸" },
  { key: "fr", label: "Français", flag: "🇫🇷" },
  { key: "de", label: "Deutsch", flag: "🇩🇪" },
  { key: "pt-BR", label: "Português (BR)", flag: "🇧🇷" },
];

const T: Record<Lang, Record<string, string>> = {
  it: {
    book: "Prenota un tavolo",
    booking: "Prenotazione",
    pickDate: "Data",
    pickTime: "Orario",
    pickTimeHint: "Seleziona un orario",
    servicePeriod: "Servizio",
    lunch: "Pranzo",
    dinner: "Cena",
    closed: "Locale chiuso per la data selezionata.",
    noSlots: "Nessuno slot disponibile.",
    area: "Area",
    pickArea: "Seleziona un'area",
    people: "Persone",
    adults: "Adulti",
    children: "Bambini",
    total: "Totale",
    name: "Nome e Cognome",
    phone: "Telefono",
    email: "Email",
    notes: "Note (opzionale)",
    notesPh: "Allergie, preferenze, occasioni speciali…",
    submit: "Conferma prenotazione",
    submitEvent: "Richiedi preventivo",
    submitting: "Invio…",
    successTitle: "Richiesta inviata",
    successBody:
      "Abbiamo ricevuto la richiesta. Ti contatteremo per conferma, se necessario.",
    errorGeneric: "Errore. Riprova tra poco.",
    required: "Compila i campi obbligatori.",
    notEnough: "Capienza insufficiente per questo orario.",
    call: "Chiama",
    whatsapp: "WhatsApp",
    sendEmail: "Invia email",
    openMaps: "Apri su Maps",
    where: "Dove siamo",
    more: "Opzioni",
    close: "Chiudi",
    recap: "Riepilogo prenotazione",

    notifyTitle: "Ricevi anche una notifica (gratis)",
    notifyHint:
      "WhatsApp apre la chat del ristorante: premi “Invia”. Telegram apre il bot: premi “Start”.",
    notifyTelegram: "Telegram (gratis)",
    notifyWhatsApp: "WhatsApp (apri e invia)",
    copyQrLink: "Copia link QR",
    openQrLink: "Apri QR",
    bookingType: "Tipo prenotazione",
    bookingReservation: "Prenotazione",
    bookingEvent: "Evento",
    eventType: "Tipologia evento",
    eventTypePlaceholder: "Es. compleanno, laurea…",
    eventTime: "Orario preferito",
    quoteBannerTitle: "Richiesta preventivo",
    quoteBannerHint: "(la conferma la dà il ristoratore)",
    loadingTimes: "Caricamento orari…",
    customType: "Tipologia personalizzata",
  },
  en: {
    book: "Book a table",
    booking: "Booking",
    pickDate: "Date",
    pickTime: "Time",
    pickTimeHint: "Select a time",
    servicePeriod: "Service",
    lunch: "Lunch",
    dinner: "Dinner",
    closed: "Restaurant is closed for the selected date.",
    noSlots: "No slots available.",
    area: "Area",
    pickArea: "Select an area",
    people: "Guests",
    adults: "Adults",
    children: "Children",
    total: "Total",
    name: "Full name",
    phone: "Phone",
    email: "Email",
    notes: "Notes (optional)",
    notesPh: "Allergies, preferences, special occasions…",
    submit: "Confirm booking",
    submitEvent: "Request a quote",
    submitting: "Sending…",
    successTitle: "Request sent",
    successBody:
      "We received your request. We will contact you if confirmation is needed.",
    errorGeneric: "Error. Please try again shortly.",
    required: "Please fill required fields.",
    notEnough: "Not enough capacity for this time.",
    call: "Call",
    whatsapp: "WhatsApp",
    sendEmail: "Send email",
    openMaps: "Open in Maps",
    where: "Location",
    more: "Options",
    close: "Close",
    recap: "Booking summary",

    notifyTitle: "Get a free notification too",
    notifyHint:
      "WhatsApp opens the restaurant chat: press “Send”. Telegram opens the bot: press “Start”.",
    notifyTelegram: "Telegram (free)",
    notifyWhatsApp: "WhatsApp (open & send)",
    copyQrLink: "Copy QR link",
    openQrLink: "Open QR",
    bookingType: "Booking type",
    bookingReservation: "Reservation",
    bookingEvent: "Event",
    eventType: "Event type",
    eventTypePlaceholder: "e.g. birthday, graduation…",
    eventTime: "Preferred time",
    quoteBannerTitle: "Quote request",
    quoteBannerHint: "(confirmation is given by the restaurant)",
    loadingTimes: "Loading times…",
    customType: "Custom type",
  },
  es: {
    book: "Reserva una mesa",
    booking: "Reserva",
    pickDate: "Fecha",
    pickTime: "Hora",
    pickTimeHint: "Selecciona una hora",
    servicePeriod: "Servicio",
    lunch: "Almuerzo",
    dinner: "Cena",
    closed: "El restaurante está cerrado en la fecha seleccionada.",
    noSlots: "No hay horarios disponibles.",
    area: "Área",
    pickArea: "Selecciona un área",
    people: "Personas",
    adults: "Adultos",
    children: "Niños",
    total: "Total",
    name: "Nombre y apellidos",
    phone: "Teléfono",
    email: "Email",
    notes: "Notas (opcional)",
    notesPh: "Alergias, preferencias, ocasiones especiales…",
    submit: "Confirmar reserva",
    submitEvent: "Solicitar presupuesto",
    submitting: "Enviando…",
    successTitle: "Solicitud enviada",
    successBody:
      "Hemos recibido tu solicitud. Te contactaremos si hace falta confirmación.",
    errorGeneric: "Error. Inténtalo de nuevo en breve.",
    required: "Completa los campos obligatorios.",
    notEnough: "Capacidad insuficiente para ese horario.",
    call: "Llamar",
    whatsapp: "WhatsApp",
    sendEmail: "Enviar email",
    openMaps: "Abrir Maps",
    where: "Ubicación",
    more: "Opciones",
    close: "Cerrar",
    recap: "Resumen",

    notifyTitle: "Recibe también una notificación (gratis)",
    notifyHint:
      "WhatsApp abre el chat del restaurante: pulsa “Enviar”. Telegram abre el bot: pulsa “Start”.",
    notifyTelegram: "Telegram (gratis)",
    notifyWhatsApp: "WhatsApp (abrir y enviar)",
    copyQrLink: "Copiar enlace QR",
    openQrLink: "Abrir QR",
    bookingType: "Tipo de reserva",
    bookingReservation: "Reserva",
    bookingEvent: "Evento",
    eventType: "Tipo de evento",
    eventTypePlaceholder: "Ej. cumpleaños, graduación…",
    eventTime: "Hora preferida",
    quoteBannerTitle: "Solicitud de presupuesto",
    quoteBannerHint: "(la confirmación la da el restaurante)",
    loadingTimes: "Cargando horarios…",
    customType: "Tipo personalizado",
  },
  fr: {
    book: "Réserver une table",
    booking: "Réservation",
    pickDate: "Date",
    pickTime: "Heure",
    pickTimeHint: "Choisissez une heure",
    servicePeriod: "Service",
    lunch: "Déjeuner",
    dinner: "Dîner",
    closed: "Le restaurant est fermé à la date sélectionnée.",
    noSlots: "Aucun créneau disponible.",
    area: "Zone",
    pickArea: "Choisissez une zone",
    people: "Personnes",
    adults: "Adultes",
    children: "Enfants",
    total: "Total",
    name: "Nom et prénom",
    phone: "Téléphone",
    email: "Email",
    notes: "Notes (optionnel)",
    notesPh: "Allergies, préférences, occasions spéciales…",
    submit: "Confirmer",
    submitEvent: "Demander un devis",
    submitting: "Envoi…",
    successTitle: "Demande envoyée",
    successBody:
      "Nous avons reçu votre demande. Nous vous contacterons si nécessaire.",
    errorGeneric: "Erreur. Réessayez bientôt.",
    required: "Veuillez remplir les champs obligatoires.",
    notEnough: "Capacité insuffisante pour cet horaire.",
    call: "Appeler",
    whatsapp: "WhatsApp",
    sendEmail: "Envoyer email",
    openMaps: "Ouvrir Maps",
    where: "Adresse",
    more: "Options",
    close: "Fermer",
    recap: "Récapitulatif",

    notifyTitle: "Recevez aussi une notification gratuite",
    notifyHint:
      "WhatsApp ouvre le chat du restaurant: appuyez sur “Envoyer”. Telegram ouvre le bot: appuyez sur “Start”.",
    notifyTelegram: "Telegram (gratuit)",
    notifyWhatsApp: "WhatsApp (ouvrir et envoyer)",
    copyQrLink: "Copier le lien QR",
    openQrLink: "Ouvrir QR",
    bookingType: "Type de réservation",
    bookingReservation: "Réservation",
    bookingEvent: "Événement",
    eventType: "Type d'événement",
    eventTypePlaceholder: "Ex. anniversaire, remise de diplôme…",
    eventTime: "Heure souhaitée",
    quoteBannerTitle: "Demande de devis",
    quoteBannerHint: "(confirmation donnée par le restaurant)",
    loadingTimes: "Chargement des horaires…",
    customType: "Type personnalisé",
  },
  de: {
    book: "Tisch reservieren",
    booking: "Reservierung",
    pickDate: "Datum",
    pickTime: "Uhrzeit",
    pickTimeHint: "Uhrzeit wählen",
    servicePeriod: "Service",
    lunch: "Mittagessen",
    dinner: "Abendessen",
    closed: "Das Restaurant ist am gewählten Datum geschlossen.",
    noSlots: "Keine Slots verfügbar.",
    area: "Bereich",
    pickArea: "Bereich auswählen",
    people: "Personen",
    adults: "Erwachsene",
    children: "Kinder",
    total: "Gesamt",
    name: "Vor- und Nachname",
    phone: "Telefon",
    email: "Email",
    notes: "Notizen (optional)",
    notesPh: "Allergien, Wünsche, besondere Anlässe…",
    submit: "Bestätigen",
    submitEvent: "Angebot anfragen",
    submitting: "Senden…",
    successTitle: "Anfrage gesendet",
    successBody:
      "Wir haben deine Anfrage erhalten. Wir melden uns ggf. zur Bestätigung.",
    errorGeneric: "Fehler. Bitte später erneut versuchen.",
    required: "Bitte Pflichtfelder ausfüllen.",
    notEnough: "Nicht genug Kapazität für diese Uhrzeit.",
    call: "Anrufen",
    whatsapp: "WhatsApp",
    sendEmail: "Email senden",
    openMaps: "In Maps öffnen",
    where: "Standort",
    more: "Optionen",
    close: "Schließen",
    recap: "Übersicht",

    notifyTitle: "Kostenlose Benachrichtigung erhalten",
    notifyHint:
      "WhatsApp öffnet den Chat des Restaurants: „Senden“ drücken. Telegram öffnet den Bot: „Start“ drücken.",
    notifyTelegram: "Telegram (gratis)",
    notifyWhatsApp: "WhatsApp (öffnen & senden)",
    copyQrLink: "QR-Link kopieren",
    openQrLink: "QR öffnen",
    bookingType: "Buchungstyp",
    bookingReservation: "Reservierung",
    bookingEvent: "Event",
    eventType: "Event-Typ",
    eventTypePlaceholder: "z.B. Geburtstag, Abschluss…",
    eventTime: "Wunschzeit",
    quoteBannerTitle: "Angebotsanfrage",
    quoteBannerHint: "(Bestätigung durch das Restaurant)",
    loadingTimes: "Zeiten werden geladen…",
    customType: "Benutzerdefiniert",
  },
  "pt-BR": {
    book: "Reserve uma mesa",
    booking: "Reserva",
    pickDate: "Data",
    pickTime: "Horário",
    pickTimeHint: "Selecione um horário",
    servicePeriod: "Serviço",
    lunch: "Almoço",
    dinner: "Jantar",
    closed: "O restaurante está fechado na data selecionada.",
    noSlots: "Sem horários disponíveis.",
    area: "Área",
    pickArea: "Selecione uma área",
    people: "Pessoas",
    adults: "Adultos",
    children: "Crianças",
    total: "Total",
    name: "Nome completo",
    phone: "Telefone",
    email: "Email",
    notes: "Observações (opcional)",
    notesPh: "Alergias, preferências, ocasiões especiais…",
    submit: "Confirmar reserva",
    submitEvent: "Solicitar orçamento",
    submitting: "Enviando…",
    successTitle: "Pedido enviado",
    successBody:
      "Recebemos seu pedido. Vamos entrar em contato se precisar confirmar.",
    errorGeneric: "Erro. Tente novamente em instantes.",
    required: "Preencha os campos obrigatórios.",
    notEnough: "Capacidade insuficiente para esse horário.",
    call: "Ligar",
    whatsapp: "WhatsApp",
    sendEmail: "Enviar email",
    openMaps: "Abrir Maps",
    where: "Local",
    more: "Opções",
    close: "Fechar",
    recap: "Resumo",

    notifyTitle: "Receba também uma notificação (grátis)",
    notifyHint:
      "WhatsApp abre o chat do restaurante: pressione “Enviar”. Telegram abre o bot: pressione “Start”.",
    notifyTelegram: "Telegram (grátis)",
    notifyWhatsApp: "WhatsApp (abrir e enviar)",
    copyQrLink: "Copiar link do QR",
    openQrLink: "Abrir QR",
    bookingType: "Tipo de reserva",
    bookingReservation: "Reserva",
    bookingEvent: "Evento",
    eventType: "Tipo de evento",
    eventTypePlaceholder: "Ex. aniversário, formatura…",
    eventTime: "Horário preferido",
    quoteBannerTitle: "Pedido de orçamento",
    quoteBannerHint: "(confirmação pelo restaurante)",
    loadingTimes: "Carregando horários…",
    customType: "Tipo personalizado",
  },
};

type RestaurantPublic = {
  id: string;
  name: string;
  slug: string;
  default_language: string;
  timezone: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  logo_url?: string | null;
  cover_url?: string | null;
  public_hours_note?: string | null;
  capacity_per_slot?: number | null;
  slot_step_minutes?: number | null;
  operating_hours?: any | null;
  closed_weekdays?: number[] | null;
  public_display_name?: string | null;
  public_place_type?: string | null;
  public_tagline?: string | null;
};

type AvailabilitySlot = { time: string; remaining: number; capacity: number };

type AvailabilityResponse = {
  restaurant: {
    slug: string;
    timezone: string;
    default_language: string;
    capacity_per_slot?: number;
    slot_step_minutes?: number;
  };
  date: string;
  closed: boolean;
  slots: AvailabilitySlot[];
};

type PublicArea = { id: string; name: string; public_visible?: boolean | null };

type PublicAreasResponse = {
  ok?: boolean;
  areas?: PublicArea[];
  error?: string;
};

async function readJsonSafe(res: Response) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function normalizePhoneForWhatsApp(
  phone: string | null | undefined,
  countryHint?: string | null,
): string | null {
  const raw = String(phone || "").trim();
  if (!raw) return null;

  let digits = raw.replace(/\D+/g, "");
  if (!digits) return null;

  if (digits.startsWith("00")) digits = digits.slice(2);

  const hint = String(countryHint || "").toLowerCase();
  const assumeItaly = !hint || hint === "it" || hint.includes("ital");

  if (
    assumeItaly &&
    !digits.startsWith("39") &&
    digits.length >= 9 &&
    digits.length <= 11
  ) {
    digits = `39${digits}`;
  }

  return digits;
}

function buildCheckinQrLink(reservationId: string | null | undefined) {
  if (!reservationId) return null;
  const base = typeof window !== "undefined" ? window.location.origin : "";
  if (!base) return null;
  return `${base}/checkin?rid=${encodeURIComponent(reservationId)}`;
}

function buildWhatsAppLink(
  restaurantPhone: string | null | undefined,
  message: string,
  countryHint?: string | null,
) {
  const digits = normalizePhoneForWhatsApp(restaurantPhone, countryHint);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

function safeCopyToClipboard(text: string) {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      return navigator.clipboard.writeText(text);
    }
  } catch {}
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.focus();
    el.select();
    document.execCommand("copy");
    document.body.removeChild(el);
    return Promise.resolve();
  } catch {
    return Promise.reject(new Error("copy_failed"));
  }
}

function phoneForTel(raw: string) {
  const cleaned = (raw || "").trim();
  if (!cleaned) return "";
  const hasPlus = cleaned.startsWith("+");
  const digits = cleaned.replace(/[^\d]/g, "");
  if (!digits) return "";
  return hasPlus ? `+${digits}` : digits;
}

function pickString(...vals: any[]): string {
  for (const v of vals) {
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

function areaAccent(index: number) {
  const presets = [
    {
      ring: "ring-cyan-400/25",
      border: "border-cyan-400/25",
      bg: "bg-cyan-500/10",
      text: "text-cyan-200",
      dot: "bg-cyan-400",
    },
    {
      ring: "ring-purple-400/25",
      border: "border-purple-400/25",
      bg: "bg-purple-500/10",
      text: "text-purple-200",
      dot: "bg-purple-400",
    },
    {
      ring: "ring-amber-400/25",
      border: "border-amber-400/25",
      bg: "bg-amber-500/10",
      text: "text-amber-200",
      dot: "bg-amber-400",
    },
    {
      ring: "ring-emerald-400/25",
      border: "border-emerald-400/25",
      bg: "bg-emerald-500/10",
      text: "text-emerald-200",
      dot: "bg-emerald-400",
    },
    {
      ring: "ring-fuchsia-400/25",
      border: "border-fuchsia-400/25",
      bg: "bg-fuchsia-500/10",
      text: "text-fuchsia-200",
      dot: "bg-fuchsia-400",
    },
  ];
  return presets[index % presets.length];
}

export default function PublicRestaurantClient({ slug }: { slug: string }) {
  const [lang, setLang] = useState<Lang>("it");
  const t = T[lang];

  const [restaurant, setRestaurant] = useState<RestaurantPublic | null>(null);
  const [loadingRestaurant, setLoadingRestaurant] = useState(true);

  const [areas, setAreas] = useState<PublicArea[]>([]);
  const [loadingAreas, setLoadingAreas] = useState(false);
  const [areaId, setAreaId] = useState("");

  const [loadingAvail, setLoadingAvail] = useState(false);
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(
    null,
  );

  const [date, setDate] = useState(todayISO());
  const [time, setTime] = useState("");

  const [servicePeriod, setServicePeriod] = useState<"lunch" | "dinner">(
    "dinner",
  );
  const [bookingMode, setBookingMode] = useState<"service" | "event">("service");

  const [eventTypeText, setEventTypeText] = useState("");

  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const pax = useMemo(
    () => Math.max(1, Number(adults || 0) + Number(children || 0)),
    [adults, children],
  );

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");

  const [honeypot, setHoneypot] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<{ id?: string } | null>(null);
  const [showRecap, setShowRecap] = useState(false);
  const [toast, setToast] = useState("");

  const meta = useMemo(
    () =>
      restaurant?.operating_hours &&
      typeof restaurant.operating_hours === "object"
        ? (restaurant.operating_hours as any).__meta
        : null,
    [restaurant?.operating_hours],
  );

  const publicDisplayName = useMemo(() => {
    return pickString(
      restaurant?.public_display_name,
      (meta as any)?.public_display_name,
      (meta as any)?.public_name,
      (meta as any)?.display_name,
    );
  }, [restaurant?.public_display_name, meta]);

  const venueType = useMemo(() => {
    return pickString(
      restaurant?.public_place_type,
      (meta as any)?.public_place_type,
      (meta as any)?.place_type,
      (meta as any)?.venue,
      (meta as any)?.type,
    );
  }, [restaurant?.public_place_type, meta]);

  const tagline = useMemo(() => {
    return pickString(
      restaurant?.public_tagline,
      (meta as any)?.public_tagline,
      (meta as any)?.tagline,
    );
  }, [restaurant?.public_tagline, meta]);

  const effectiveName = useMemo(() => {
    return pickString(publicDisplayName, restaurant?.name, slug);
  }, [publicDisplayName, restaurant?.name, slug]);

  const coverStyle = useMemo(() => {
    const cover = restaurant?.cover_url;
    if (!cover) return {} as CSSProperties;
    return {
      backgroundImage: `url(${cover})`,
      backgroundSize: "cover",
      backgroundPosition: "center",
    } as CSSProperties;
  }, [restaurant?.cover_url]);

  const fullAddress = useMemo(() => {
    const parts: string[] = [];
    if (restaurant?.address) parts.push(restaurant.address);
    if (restaurant?.city) parts.push(restaurant.city);
    if (restaurant?.country) parts.push(restaurant.country);
    return parts.filter(Boolean).join(", ");
  }, [restaurant?.address, restaurant?.city, restaurant?.country]);

  const mapsQuery = useMemo(() => {
    const q = [effectiveName, fullAddress].filter(Boolean).join(" ");
    return q.trim();
  }, [effectiveName, fullAddress]);

  const mapOpenUrl = useMemo(() => {
    if (!mapsQuery) return "";
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      mapsQuery,
    )}`;
  }, [mapsQuery]);

  const mapEmbedUrl = useMemo(() => {
    if (!mapsQuery) return "";
    return `https://www.google.com/maps?q=${encodeURIComponent(
      mapsQuery,
    )}&output=embed`;
  }, [mapsQuery]);

  const telHref = useMemo(() => {
    const v = restaurant?.phone ? phoneForTel(restaurant.phone) : "";
    return v ? `tel:${v}` : "";
  }, [restaurant?.phone]);

  const waHref = useMemo(() => {
    const digits = normalizePhoneForWhatsApp(
      restaurant?.phone || null,
      restaurant?.country || null,
    );
    return digits ? `https://wa.me/${digits}` : "";
  }, [restaurant?.phone, restaurant?.country]);

  const mailHref = useMemo(() => {
    const v = (restaurant?.email || "").trim();
    return v ? `mailto:${v}` : "";
  }, [restaurant?.email]);

  const areaName = useMemo(
    () => areas.find((a) => a.id === areaId)?.name || "",
    [areas, areaId],
  );

  // ===== Fetch restaurant
  useEffect(() => {
    let mounted = true;
    const run = async () => {
      try {
        setLoadingRestaurant(true);
        setError("");
        const res = await fetch(
          `/api/public/restaurants/${encodeURIComponent(slug)}`,
          { cache: "no-store" },
        );
        const j = await readJsonSafe(res);
        if (!res.ok) throw new Error((j as any)?.error || "Restaurant error");
        const r: RestaurantPublic = (j as any)?.restaurant;
        if (!mounted) return;
        setRestaurant(r);

        const dl = (r?.default_language || "it") as Lang;
        if (LANGS.some((x) => x.key === dl)) setLang(dl);
      } catch (e: any) {
        console.error(e);
        if (!mounted) return;
        setError(e?.message || t.errorGeneric);
      } finally {
        if (!mounted) return;
        setLoadingRestaurant(false);
      }
    };
    run();
    return () => {
      mounted = false;
    };
  }, [slug, t.errorGeneric]);

  // ===== Fetch areas
  useEffect(() => {
    let alive = true;
    const run = async () => {
      if (!slug) return;
      try {
        setLoadingAreas(true);
        const res = await fetch(
          `/api/public/areas?slug=${encodeURIComponent(slug)}`,
          { cache: "no-store" },
        );
        const j = (await readJsonSafe(res)) as PublicAreasResponse | null;
        if (!res.ok) throw new Error((j as any)?.error || "Areas error");
        const list = Array.isArray(j?.areas) ? j!.areas! : [];
        const visible = list.filter((a) => a?.public_visible !== false);
        if (!alive) return;
        setAreas(visible);

        if (visible.length === 0) {
          setAreaId("");
        } else {
          const stillValid = visible.some((x) => x.id === areaId);
          if (!stillValid) setAreaId(visible[0].id);
        }
      } catch (e: any) {
        console.error("fetch areas error", e);
        if (!alive) return;
        setAreas([]);
        setAreaId("");
      } finally {
        if (!alive) return;
        setLoadingAreas(false);
      }
    };
    run();
    return () => {
      alive = false;
    };
  }, [slug, areaId]);

  // ===== Fetch availability (used for service capacity + event time presets)
  useEffect(() => {
    let mounted = true;
    const run = async () => {
      if (!slug || !date) return;
      try {
        setLoadingAvail(true);
        setError("");
        setTime("");
        const url = `/api/public/availability?slug=${encodeURIComponent(
          slug,
        )}&date=${encodeURIComponent(date)}`;
        const res = await fetch(url, { cache: "no-store" });
        const j = await readJsonSafe(res);
        if (!res.ok) throw new Error((j as any)?.error || "Availability error");
        if (!mounted) return;
        setAvailability(j as AvailabilityResponse);
      } catch (e: any) {
        console.error(e);
        if (!mounted) return;
        setAvailability(null);
        setError(e?.message || t.errorGeneric);
      } finally {
        if (!mounted) return;
        setLoadingAvail(false);
      }
    };
    run();
    return () => {
      mounted = false;
    };
  }, [slug, date, t.errorGeneric]);

  const areaRequired = useMemo(() => (areas?.length || 0) > 0, [areas]);

  const canSubmit = useMemo(() => {
    if (!date || !time) return false;
    if (!name.trim() || !phone.trim()) return false;
    if (areaRequired && !areaId) return false;

    if (bookingMode === "event") return true;

    if (!availability || availability.closed) return false;
    const slot = availability.slots.find((s) => s.time === time);
    if (!slot) return false;
    return slot.remaining >= pax;
  }, [date, time, name, phone, areaRequired, areaId, bookingMode, availability, pax]);

  const submit = async () => {
    setError("");
    setSuccess(null);
    setShowRecap(false);

    if (!name.trim() || !phone.trim() || !date || !time) {
      setError(t.required);
      return;
    }
    if (areaRequired && !areaId) {
      setError(t.pickArea);
      return;
    }

    if (honeypot && honeypot.trim()) {
      setError(t.errorGeneric);
      return;
    }

    if (bookingMode === "service") {
      const slot = availability?.slots?.find((s) => s.time === time);
      if (!slot) {
        setError(t.pickTimeHint);
        return;
      }
      if (slot.remaining < pax) {
        setError(t.notEnough);
        return;
      }
    }

    try {
      setSubmitting(true);

      // ===== EVENT => public inquiry (quote request)
      if (bookingMode === "event") {
        const et = (eventTypeText || "").trim();
        const base = (notes || "").trim();
        const prefix = et ? `[EVENTO] ${et}` : `[EVENTO]`;
        const message = base ? `${prefix} · ${base}` : prefix;

        const payload = {
          slug,
          full_name: name.trim(),
          phone: phone.trim() || null,
          email: email.trim() || null,
          adults: Math.max(0, Math.trunc(adults || 0)),
          children: Math.max(0, Math.trunc(children || 0)),
          preferred_date: date || null,
          preferred_time: time || null,
          event_id: null as string | null,
          message,
          source: "public_form",
          // API honeypot accepts hp/website/company; send hp to be safe
          hp: honeypot || "",
          // also pass extra fields (API can ignore)
          area_id: areaId || null,
          area: areaName || null,
          lang,
          meta: {
            reservation_kind: "event",
            service_period: null,
          },
        };

        const res = await fetch("/api/public/event-inquiries", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const j = await readJsonSafe(res);
        if (!res.ok) throw new Error((j as any)?.error || t.errorGeneric);

        setSuccess({ id: (j as any)?.inquiry?.id || (j as any)?.id });
        setShowRecap(true);
        return;
      }

      // ===== SERVICE => normal reservation
      const notesFinal = (() => {
        const base = (notes || "").trim();
        return base || null;
      })();

      const payload = {
        slug,
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || null,
        date,
        time,
        adults: Math.max(1, Math.trunc(adults || 0)),
        children: Math.max(0, Math.trunc(children || 0)),
        pax,
        notes: notesFinal,
        lang,
        area_id: areaId || null,
        area: areaName || null,
        reservation_kind: "service",
        service_period: servicePeriod,
        source: "public_form",
        honeypot: honeypot || "",
      };

      const res = await fetch("/api/public/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const j = await readJsonSafe(res);
      if (!res.ok) throw new Error((j as any)?.error || t.errorGeneric);

      setSuccess({ id: (j as any)?.reservation?.id });
      setShowRecap(true);

      const url = `/api/public/availability?slug=${encodeURIComponent(
        slug,
      )}&date=${encodeURIComponent(date)}`;
      const ares = await fetch(url, { cache: "no-store" });
      const aj = await readJsonSafe(ares);
      if (ares.ok) setAvailability(aj as AvailabilityResponse);
    } catch (e: any) {
      console.error(e);
      setError(e?.message || t.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  const brandNameStyle: CSSProperties = {
    fontFamily:
      'ui-serif, "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif',
    letterSpacing: "-0.02em",
  };

  const eventTypePresets = useMemo(
    () => [
      "COMPLEANNO",
      "FINE ANNO SCOLASTICO",
      "MATRIMONIO",
      "ANNIVERSARIO",
      "FESTA AZIENDALE",
      "CRESIMA",
      "COMUNIONE",
      "LAUREA",
      "DIPLOMA",
      "EVENTO PRIVATO",
      "ALTRO",
    ],
    [],
  );

  const availableTimes = useMemo(() => {
    const times = Array.isArray(availability?.slots)
      ? availability!.slots
          .map((s) => s?.time)
          .filter((x): x is string => typeof x === "string" && !!x.trim())
      : [];
    const uniq = Array.from(new Set(times));
    uniq.sort();
    return uniq;
  }, [availability]);

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white">
      {restaurant?.cover_url ? (
        <div className="absolute inset-0 z-0 opacity-5" style={coverStyle} />
      ) : null}

      {showRecap && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="relative max-h-[90vh] w-full max-w-lg overflow-auto rounded-3xl border border-white/12 bg-slate-900/95 p-6 shadow-2xl backdrop-blur">
            <button
              onClick={() => setShowRecap(false)}
              className="absolute right-4 top-4 h-9 w-9 rounded-xl border border-white/14 bg-white/5 hover:bg-white/10 grid place-items-center"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>

            <h2 className="mb-2 text-2xl font-extrabold">{t.recap}</h2>
            <p className="mb-6 text-sm text-white/60">{t.successBody}</p>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-white/60">ID</span>
                <span className="font-mono">{success?.id || "—"}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-white/60">{t.pickDate}</span>
                <span>{date}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-white/60">{t.pickTime}</span>
                <span>{time}</span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-white/60">{t.bookingType}</span>
                <span>
                  {bookingMode === "event"
                    ? t.bookingEvent
                    : t.bookingReservation}
                </span>
              </div>

              {bookingMode === "service" ? (
                <div className="flex justify-between gap-4">
                  <span className="text-white/60">{t.servicePeriod}</span>
                  <span>{servicePeriod === "lunch" ? t.lunch : t.dinner}</span>
                </div>
              ) : null}

              {bookingMode === "event" ? (
                <div className="flex justify-between gap-4">
                  <span className="text-white/60">{t.eventType}</span>
                  <span>{eventTypeText?.trim() || "—"}</span>
                </div>
              ) : null}

              <div className="flex justify-between gap-4">
                <span className="text-white/60">{t.people}</span>
                <span>{pax}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-white/60">{t.area}</span>
                <span>{areaName || "—"}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-white/60">{t.name}</span>
                <span>{name}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-white/60">{t.phone}</span>
                <span>
                  {phone} {email ? `• ${email}` : ""}
                </span>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-white/12 bg-white/3 p-4">
              <div className="text-sm font-extrabold">{t.notifyTitle}</div>
              <div className="mt-1 text-xs text-white/60">{t.notifyHint}</div>

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ? (
                  <a
                    href={
                      success?.id
                        ? `https://t.me/${process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME}?start=${encodeURIComponent(
                            bookingMode === "event"
                              ? `inq_${success.id}`
                              : `rid_${success.id}`,
                          )}`
                        : "#"
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="h-11 px-4 rounded-2xl border border-white/14 bg-black/30 hover:bg-black/40 text-white/90 font-extrabold inline-flex items-center justify-center gap-2"
                    aria-disabled={!success?.id}
                    onClick={(e) => {
                      if (!success?.id) e.preventDefault();
                    }}
                  >
                    <MessageCircle className="h-4 w-4" />
                    {t.notifyTelegram}
                  </a>
                ) : (
                  <button
                    className="h-11 px-4 rounded-2xl border border-white/10 bg-black/20 text-white/40 font-extrabold inline-flex items-center justify-center gap-2 cursor-not-allowed"
                    title="Bot Telegram non configurato"
                    disabled
                  >
                    <MessageCircle className="h-4 w-4" />
                    {t.notifyTelegram}
                  </button>
                )}

                <a
                  href={(() => {
                    const qr =
                      bookingMode === "service"
                        ? buildCheckinQrLink(success?.id)
                        : null;
                    const isEvent = bookingMode === "event";
                    const msg =
                      `Ciao! Ho appena inviato una richiesta su WePax per ${effectiveName}.\n` +
                      `Tipo: ${isEvent ? "EVENTO" : "PRENOTAZIONE"}\n` +
                      `Codice: ${success?.id || ""}\n` +
                      `Data: ${date}  Ora: ${time}  Pax: ${pax}\n` +
                      (isEvent && eventTypeText?.trim()
                        ? `Evento: ${eventTypeText.trim()}\n`
                        : "") +
                      (qr ? `QR: ${qr}\n` : "") +
                      `Invio questo messaggio per ricevere conferma su WhatsApp.`;
                    return (
                      buildWhatsAppLink(
                        restaurant?.phone || null,
                        msg,
                        restaurant?.country || null,
                      ) || "#"
                    );
                  })()}
                  target="_blank"
                  rel="noreferrer"
                  className="h-11 px-4 rounded-2xl border border-white/14 bg-emerald-500/10 hover:bg-emerald-500/15 text-white/90 font-extrabold inline-flex items-center justify-center gap-2"
                  onClick={(e) => {
                    const hasPhone = !!(
                      restaurant?.phone &&
                      normalizePhoneForWhatsApp(
                        restaurant.phone,
                        restaurant.country,
                      )
                    );
                    if (!hasPhone) e.preventDefault();
                  }}
                  title={
                    !restaurant?.phone
                      ? "Numero WhatsApp del ristorante non disponibile"
                      : undefined
                  }
                >
                  <PhoneCall className="h-4 w-4" />
                  {t.notifyWhatsApp}
                </a>
              </div>

              {bookingMode === "service" ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={buildCheckinQrLink(success?.id) || "#"}
                    target="_blank"
                    rel="noreferrer"
                    className="h-9 px-3 rounded-xl border border-white/12 bg-white/5 hover:bg-white/10 text-white/80 text-xs font-extrabold inline-flex items-center gap-2"
                    onClick={(e) => {
                      if (!success?.id) e.preventDefault();
                    }}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {t.openQrLink}
                  </a>
                  <button
                    type="button"
                    className="h-9 px-3 rounded-xl border border-white/12 bg-white/5 hover:bg-white/10 text-white/80 text-xs font-extrabold inline-flex items-center gap-2"
                    onClick={async () => {
                      const qr = buildCheckinQrLink(success?.id);
                      if (!qr) return;
                      try {
                        await safeCopyToClipboard(qr);
                        setToast("Link QR copiato ✅");
                        setTimeout(() => setToast(""), 2000);
                      } catch {
                        setToast("Copia non riuscita");
                        setTimeout(() => setToast(""), 2000);
                      }
                    }}
                  >
                    <Sparkles className="h-4 w-4" />
                    {t.copyQrLink}
                  </button>
                </div>
              ) : null}

              {!!toast && <div className="mt-2 text-xs text-white/70">{toast}</div>}
            </div>

            <button
              onClick={() => setShowRecap(false)}
              className="mt-6 h-11 px-4 rounded-2xl border border-white/14 bg-white/5 hover:bg-white/10 text-white/90 font-extrabold w-full"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}

      <div className="sticky top-0 z-40 border-b border-white/12 bg-black/40 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="text-sm font-extrabold">WePax</div>
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as Lang)}
            className="h-10 rounded-xl bg-black/35 border border-white/12 text-white/90 px-3 text-sm outline-none"
          >
            {LANGS.map((l) => (
              <option key={l.key} value={l.key}>
                {l.flag} {l.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-6">
            <div className="overflow-hidden rounded-3xl border border-white/12 bg-gradient-to-br from-white/8 to-white/3 p-6">
              <div className="flex items-start gap-4 mb-6">
                <div className="relative shrink-0">
                  <div className="relative h-20 w-44 sm:h-24 sm:w-56 md:h-28 md:w-64 overflow-hidden rounded-3xl border border-white/14 bg-gradient-to-br from-white/[0.10] to-white/[0.03] shadow-[0_18px_60px_rgba(0,0,0,0.38)]">
                    <div className="pointer-events-none absolute inset-0 rounded-3xl ring-1 ring-white/10" />
                    {restaurant?.logo_url ? (
                      <Image
                        src={restaurant.logo_url}
                        alt={`${restaurant.name} logo`}
                        fill
                        sizes="(max-width: 640px) 176px, (max-width: 768px) 208px, 240px"
                        className="object-contain p-2 sm:p-2.5 md:p-3 drop-shadow-[0_10px_18px_rgba(0,0,0,0.35)]"
                        priority
                        unoptimized
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-white/85 font-black text-xl tracking-tight">
                        {restaurant?.name?.slice(0, 2)?.toUpperCase() || "R"}
                      </div>
                    )}
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-5 w-5 text-white/55 shrink-0" />
                    <h1
                      className="truncate text-2xl font-extrabold tracking-tight"
                      style={brandNameStyle}
                    >
                      {effectiveName}
                    </h1>
                  </div>

                  {venueType || tagline || restaurant?.public_hours_note ? (
                    <div className="mt-1.5 space-y-0.5">
                      {venueType ? (
                        <p className="text-[11px] uppercase tracking-[0.22em] text-white/45">
                          {venueType}
                        </p>
                      ) : null}
                      {tagline ? <p className="text-sm text-white/70">{tagline}</p> : null}
                      {restaurant?.public_hours_note ? (
                        <p className="text-sm text-white/65 italic">
                          {restaurant.public_hours_note}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>

              <h2 className="mb-4 text-lg font-extrabold text-cyan-300/90">
                {t.book}
              </h2>

              {loadingRestaurant ? (
                <div className="flex items-center gap-2 text-sm text-white/50">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading…
                </div>
              ) : null}
            </div>

            <div className="space-y-3">
              <div className="rounded-2xl border border-white/12 bg-white/5 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <PhoneCall className="h-4 w-4 text-cyan-400/70" />
                  <span className="text-xs uppercase tracking-widest text-white/50">
                    {t.phone}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm">{restaurant?.phone || "—"}</span>
                  <div className="flex gap-1">
                    {telHref && (
                      <a
                        href={telHref}
                        className="h-8 w-8 rounded-lg border border-white/12 bg-white/5 hover:bg-white/10 grid place-items-center transition"
                        title={t.call}
                      >
                        <PhoneCall className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {waHref && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 w-8 rounded-lg border border-white/12 bg-white/5 hover:bg-white/10 grid place-items-center transition"
                        title={t.whatsapp}
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-white/12 bg-white/5 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Mail className="h-4 w-4 text-cyan-400/70" />
                  <span className="text-xs uppercase tracking-widest text-white/50">
                    {t.email}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm text-white/75">
                    {restaurant?.email || "—"}
                  </span>
                  {mailHref && (
                    <a
                      href={mailHref}
                      className="h-8 w-8 rounded-lg border border-white/12 bg-white/5 hover:bg-white/10 grid place-items-center transition"
                      title={t.sendEmail}
                    >
                      <Mail className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-white/12 bg-white/5 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <MapPin className="h-4 w-4 text-cyan-400/70" />
                  <span className="text-xs uppercase tracking-widest text-white/50">
                    {t.where}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm text-white/75">{fullAddress || "—"}</span>
                  {mapOpenUrl && (
                    <a
                      href={mapOpenUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 w-8 rounded-lg border border-white/12 bg-white/5 hover:bg-white/10 grid place-items-center flex-shrink-0 transition"
                      title={t.openMaps}
                    >
                      <Map className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            {mapEmbedUrl ? (
              <iframe
                src={mapEmbedUrl}
                className="h-80 w-full rounded-2xl border border-white/12"
                style={{ border: "1px solid rgba(255,255,255,0.12)" }}
                allowFullScreen={true}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            ) : null}
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl border border-white/12 bg-gradient-to-br from-white/8 to-white/3 p-6">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-extrabold">
                <Sparkles className="h-5 w-5 text-cyan-400" />
                {t.booking}
              </h2>

              {loadingAvail ? (
                <div className="flex items-center gap-2 text-sm text-white/50">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading…
                </div>
              ) : null}

              {error ? (
                <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 flex gap-2 text-sm text-red-200">
                  <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              ) : null}

              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-widest text-white/60">
                    {t.bookingType}
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setBookingMode("service")}
                      className={[
                        "h-11 rounded-2xl border px-4 text-sm font-semibold transition",
                        bookingMode === "service"
                          ? "border-cyan-300/40 bg-cyan-400/10 text-cyan-100"
                          : "border-white/16 bg-black/25 text-white/80 hover:bg-white/5",
                      ].join(" ")}
                    >
                      {t.bookingReservation}
                    </button>

                    <button
                      type="button"
                      onClick={() => setBookingMode("event")}
                      className={[
                        "h-11 rounded-2xl border px-4 text-sm font-semibold transition",
                        bookingMode === "event"
                          ? "border-cyan-300/40 bg-cyan-400/10 text-cyan-100"
                          : "border-white/16 bg-black/25 text-white/80 hover:bg-white/5",
                      ].join(" ")}
                    >
                      {t.bookingEvent}
                    </button>
                  </div>
                </div>

                {bookingMode === "service" ? (
                  <div>
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-widest text-white/60">
                      {t.servicePeriod}
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setServicePeriod("lunch")}
                        className={[
                          "h-11 rounded-2xl border px-4 text-sm font-semibold transition",
                          servicePeriod === "lunch"
                            ? "border-cyan-300/40 bg-cyan-400/10 text-cyan-100"
                            : "border-white/16 bg-black/25 text-white/80 hover:bg-white/5",
                        ].join(" ")}
                      >
                        {t.lunch}
                      </button>

                      <button
                        type="button"
                        onClick={() => setServicePeriod("dinner")}
                        className={[
                          "h-11 rounded-2xl border px-4 text-sm font-semibold transition",
                          servicePeriod === "dinner"
                            ? "border-cyan-300/40 bg-cyan-400/10 text-cyan-100"
                            : "border-white/16 bg-black/25 text-white/80 hover:bg-white/5",
                        ].join(" ")}
                      >
                        {t.dinner}
                      </button>
                    </div>
                  </div>
                ) : null}

                {bookingMode === "event" ? (
                  <div className="mt-2 space-y-3">
                    <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/5 px-3 py-2 text-xs text-cyan-100/80">
                      <span className="font-extrabold">{t.quoteBannerTitle}</span>{" "}
                      <span className="text-white/60">{t.quoteBannerHint}</span>
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-semibold uppercase tracking-widest text-white/60">
                        {t.eventType}
                      </label>

                      {(() => {
                        const selected = (eventTypeText || "").trim();
                        const isPreset =
                          !!selected && eventTypePresets.includes(selected);
                        const isCustom =
                          !!selected && !eventTypePresets.includes(selected);

                        return (
                          <div className="space-y-2">
                            <div className="flex flex-wrap gap-2">
                              {eventTypePresets.map((p) => {
                                const active =
                                  (p !== "ALTRO" && selected === p) ||
                                  (p === "ALTRO" && isCustom);

                                return (
                                  <button
                                    key={p}
                                    type="button"
                                    onClick={() => {
                                      if (p === "ALTRO") {
                                        if (isPreset) setEventTypeText("");
                                        return;
                                      }
                                      setEventTypeText(p);
                                    }}
                                    className={[
                                      "h-9 rounded-xl border px-3 text-xs font-extrabold transition inline-flex items-center justify-center",
                                      active
                                        ? "border-cyan-400/55 bg-cyan-400/10 text-white"
                                        : "border-white/16 bg-black/20 hover:bg-white/5 text-white/80",
                                    ].join(" ")}
                                  >
                                    {p}
                                  </button>
                                );
                              })}
                            </div>

                            {isCustom ? (
                              <div className="text-[11px] text-white/55">
                                {t.customType}:{" "}
                                <span className="text-white/80 font-semibold">
                                  {selected}
                                </span>
                              </div>
                            ) : null}

                            {!selected || isPreset ? (
                              <input
                                value={isPreset ? "" : selected}
                                onChange={(e) => setEventTypeText(e.target.value)}
                                placeholder={t.eventTypePlaceholder}
                                className="w-full h-11 rounded-2xl border border-white/16 bg-black/25 px-4 text-sm font-semibold text-white/90 placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
                              />
                            ) : null}
                          </div>
                        );
                      })()}
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-semibold uppercase tracking-widest text-white/60">
                        {t.eventTime}
                      </label>

                      {availableTimes.length === 0 ? (
                        <>
                          <div className="flex items-center gap-2 text-sm text-white/50">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            {t.loadingTimes}
                          </div>

                          <input
                            type="time"
                            value={time}
                            onChange={(e) => setTime(e.target.value)}
                            className="mt-3 w-full h-11 rounded-2xl border border-white/16 bg-black/25 px-4 text-sm font-semibold text-white/90 focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
                          />

                          {!time ? (
                            <div className="text-xs text-white/50 mt-2">
                              {t.pickTimeHint}
                            </div>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <div className="grid grid-cols-4 gap-2">
                            {availableTimes.map((tt) => {
                              const active = time === tt;
                              return (
                                <button
                                  key={tt}
                                  type="button"
                                  onClick={() => setTime(tt)}
                                  className={[
                                    "h-9 rounded-xl border px-2 flex items-center justify-center transition text-xs font-extrabold",
                                    active
                                      ? "border-cyan-400/55 bg-cyan-400/10 text-white"
                                      : "border-white/16 bg-black/20 hover:bg-white/5 text-white/85",
                                  ].join(" ")}
                                >
                                  {tt}
                                </button>
                              );
                            })}
                          </div>

                          {!time ? (
                            <div className="text-xs text-white/50 mt-2">
                              {t.pickTimeHint}
                            </div>
                          ) : null}
                        </>
                      )}
                    </div>
                  </div>
                ) : null}

                <div>
                  <label className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-white/60">
                    <CalendarDays className="h-4 w-4 text-cyan-400/70" />
                    {t.pickDate}
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full h-11 rounded-2xl bg-black/25 border border-white/16 text-white/90 px-4 pr-12 outline-none focus:border-cyan-400/40"
                  />
                </div>

                {bookingMode === "service" ? (
                  <div>
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-widest text-white/60">
                      {t.pickTime}
                    </label>

                    {availability?.closed ? (
                      <div className="text-sm text-orange-300/80 bg-orange-500/10 border border-orange-500/20 rounded-xl p-3">
                        {t.closed}
                      </div>
                    ) : null}

                    {!availability?.closed &&
                    (availability?.slots?.length || 0) === 0 ? (
                      <div className="text-sm text-orange-300/80 bg-orange-500/10 border border-orange-500/20 rounded-xl p-3">
                        {t.noSlots}
                      </div>
                    ) : null}

                    {!availability?.closed &&
                    (availability?.slots?.length || 0) > 0 ? (
                      <div className="grid grid-cols-4 gap-2">
                        {availability!.slots.map((s) => {
                          const disabled = s.remaining <= 0 || s.remaining < pax;
                          const active = time === s.time;
                          return (
                            <button
                              key={s.time}
                              type="button"
                              onClick={() => setTime(s.time)}
                              disabled={disabled}
                              className={[
                                "h-9 rounded-xl border px-2 flex items-center justify-center transition text-xs font-extrabold",
                                active
                                  ? "border-cyan-400/55 bg-cyan-400/10 text-white"
                                  : "border-white/16 bg-black/20 hover:bg-white/5 text-white/85",
                                disabled ? "opacity-35 cursor-not-allowed" : "",
                              ].join(" ")}
                              title={disabled ? t.notEnough : ""}
                            >
                              {s.time}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}

                    {!time ? (
                      <div className="text-xs text-white/50 mt-2">
                        {t.pickTimeHint}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-widest text-white/60">
                    {t.area}
                  </label>

                  {loadingAreas ? (
                    <div className="flex items-center gap-2 text-sm text-white/50">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading…
                    </div>
                  ) : null}

                  {areas.length === 0 ? (
                    <div className="text-xs text-white/50">
                      Nessuna area configurata.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {areas.map((a, idx) => {
                        const acc = areaAccent(idx);
                        const active = areaId === a.id;
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => setAreaId(a.id)}
                            className={[
                              "inline-flex items-center gap-2 px-3 py-2 rounded-2xl border text-sm font-extrabold transition",
                              active
                                ? `${acc.border} ${acc.bg} ${acc.text} ring-2 ${acc.ring}`
                                : "border-white/14 bg-black/20 text-white/75 hover:bg-white/5",
                            ].join(" ")}
                          >
                            <span
                              className={`h-2 w-2 rounded-full ${
                                active ? acc.dot : "bg-white/30"
                              }`}
                            />
                            {a.name}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {areas.length > 0 && !areaId ? (
                    <div className="mt-2 text-xs text-white/50">{t.pickArea}</div>
                  ) : null}
                </div>

                <div>
                  <label className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-white/60">
                    <Users className="h-4 w-4 text-cyan-400/70" />
                    {t.people}
                  </label>
                  <div className="text-sm text-white/75 mb-2">
                    {t.total}:{" "}
                    <span className="font-extrabold text-cyan-300">{pax}</span>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="flex-1 text-sm text-white/75">{t.adults}</span>
                      <button
                        type="button"
                        onClick={() => setAdults((v) => Math.max(1, (v || 0) - 1))}
                        className="h-9 w-9 rounded-xl border border-white/16 bg-white/5 hover:bg-white/10 grid place-items-center"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <div className="w-8 text-center font-semibold">{adults}</div>
                      <button
                        type="button"
                        onClick={() => setAdults((v) => Math.min(50, (v || 0) + 1))}
                        className="h-9 w-9 rounded-xl border border-white/16 bg-white/5 hover:bg-white/10 grid place-items-center"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="flex-1 text-sm text-white/75">
                        {t.children}
                      </span>
                      <button
                        type="button"
                        onClick={() => setChildren((v) => Math.max(0, (v || 0) - 1))}
                        className="h-9 w-9 rounded-xl border border-white/16 bg-white/5 hover:bg-white/10 grid place-items-center"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <div className="w-8 text-center font-semibold">{children}</div>
                      <button
                        type="button"
                        onClick={() => setChildren((v) => Math.min(50, (v || 0) + 1))}
                        className="h-9 w-9 rounded-xl border border-white/16 bg-white/5 hover:bg-white/10 grid place-items-center"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="pt-2 space-y-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-widest text-white/60">
                      {t.name}
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full h-11 rounded-2xl bg-black/25 border border-white/16 text-white/90 px-4 outline-none focus:border-cyan-400/40"
                      placeholder="Mario Rossi"
                      autoComplete="name"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-widest text-white/60">
                      {t.phone}
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full h-11 rounded-2xl bg-black/25 border border-white/16 text-white/90 px-4 outline-none focus:border-cyan-400/40"
                      placeholder="+39 333 111 2222"
                      autoComplete="tel"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-widest text-white/60">
                      {t.email}
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-11 rounded-2xl bg-black/25 border border-white/16 text-white/90 px-4 outline-none focus:border-cyan-400/40"
                      placeholder="mario@mail.com"
                      autoComplete="email"
                    />
                  </div>

                  <input
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden="true"
                    className="absolute left-[-10000px] top-auto h-0 w-0 overflow-hidden opacity-0 pointer-events-none"
                  />

                  <details className="group rounded-xl border border-white/12 bg-black/15">
                    <summary className="cursor-pointer p-3 select-none font-semibold text-sm flex items-center gap-2 hover:bg-white/5">
                      <Sparkles className="h-4 w-4 text-white/50 group-open:rotate-12 transition" />
                      {t.more}
                    </summary>
                    <div className="px-3 pb-3 pt-2 border-t border-white/10 space-y-3">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-widest text-white/60">
                          {t.notes}
                        </label>
                        <textarea
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          rows={3}
                          className="w-full rounded-2xl bg-black/25 border border-white/16 text-white/90 px-4 py-3 outline-none focus:border-cyan-400/40 resize-none"
                          placeholder={t.notesPh}
                        />
                      </div>
                    </div>
                  </details>
                </div>

                <button
                  onClick={submit}
                  disabled={!canSubmit || submitting}
                  className={[
                    "w-full h-11 rounded-2xl font-extrabold transition flex items-center justify-center gap-2",
                    canSubmit && !submitting
                      ? "bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-600 hover:to-purple-600 text-white"
                      : "bg-white/5 text-white/50 cursor-not-allowed",
                  ].join(" ")}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t.submitting}
                    </>
                  ) : bookingMode === "event" ? (
                    t.submitEvent
                  ) : (
                    t.submit
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="border-t border-white/12 bg-black/20 py-6 text-center text-xs text-white/40 mt-12">
        Powered by WePax © {new Date().getFullYear()}
      </footer>

      {success?.id ? (
        <div className="fixed bottom-4 right-4 flex items-center gap-3 rounded-2xl border border-green-500/30 bg-green-500/10 px-4 py-3 text-green-200">
          <CheckCircle2 className="h-5 w-5" />
          <div className="text-sm font-medium">{t.successTitle}</div>
        </div>
      ) : null}
    </div>
  );
}