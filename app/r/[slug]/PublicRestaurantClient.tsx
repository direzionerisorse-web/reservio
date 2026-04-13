"use client";

import type { CSSProperties } from "react";
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";

import {
  Loader2,
  CheckCircle2,
  AlertTriangle,
  PhoneCall,
  Mail,
  MapPin,
  Plus,
  Minus,
  MessageCircle,
  X,
  Sparkles,
  ChevronRight,
  Clock3,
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
    notesPh: "Allergie, preferenze, richieste speciali…",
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
    close: "Chiudi",
    recap: "Riepilogo prenotazione",
    notifyTitle: "Ricevi anche una notifica",
    notifyHint:
      "WhatsApp apre la chat del ristorante: premi “Invia”. Telegram apre il bot: premi “Start”.",
    notifyTelegram: "Telegram",
    notifyWhatsApp: "WhatsApp",
    notifyEmail: "Email",
    copyQrLink: "Copia link QR",
    openQrLink: "Apri QR",
    bookingType: "Tipo prenotazione",
    bookingReservation: "Prenotazione",
    bookingEvent: "Evento",
    eventType: "Tipologia evento",
    eventTypePlaceholder: "Es. compleanno, laurea…",
    quoteBannerTitle: "Richiesta preventivo",
    quoteBannerHint: "(la conferma la dà il ristoratore)",
    loadingTimes: "Caricamento orari…",
    customType: "Tipologia personalizzata",
    poweredBy: "Powered by",
    heroEyebrow: "Prenotazione online",
    heroBody:
      "Prima scegli data, persone e orario. I dati di contatto arrivano dopo.",
    privacyTitle: "Privacy e consenso",
    privacyConsent:
      "Dichiaro di aver letto l’informativa privacy e autorizzo il trattamento dei dati per la gestione della prenotazione o della richiesta evento.",
    privacyRequired: "Devi accettare il consenso privacy per continuare.",
    privacyLinkLabel: "Informativa privacy",
    finalStepTitle: "Ultimo passaggio",
    finalStepHint:
      "Controlla i dati inseriti e invia la richiesta. Ti contatteremo se servirà una conferma.",
    eventModeBadge: "Richiesta evento",
    serviceModeBadge: "Prenotazione tavolo",
    mapCardTitle: "Come raggiungerci",
    slotRemaining: "posti rimasti",
    slotFull: "Completo",
    yourDetails: "I tuoi dati",
    guestNotes: "Richieste aggiuntive",
    usefulInfo: "Informazioni utili",
    reservationFlow: "Prenota in pochi passaggi",
    reservationFlowBody:
      "Scegli prima data, persone e orario. I dati di contatto arrivano dopo.",
    selected: "Selezionato",
    openingHours: "Apertura",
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
    close: "Close",
    recap: "Booking summary",
    notifyTitle: "Get a free notification too",
    notifyHint:
      "WhatsApp opens the restaurant chat: press “Send”. Telegram opens the bot: press “Start”.",
    notifyTelegram: "Telegram",
    notifyWhatsApp: "WhatsApp",
    notifyEmail: "Email",
    copyQrLink: "Copy QR link",
    openQrLink: "Open QR",
    bookingType: "Booking type",
    bookingReservation: "Reservation",
    bookingEvent: "Event",
    eventType: "Event type",
    eventTypePlaceholder: "e.g. birthday, graduation…",
    quoteBannerTitle: "Quote request",
    quoteBannerHint: "(confirmation is given by the restaurant)",
    loadingTimes: "Loading times…",
    customType: "Custom type",
    poweredBy: "Powered by",
    heroEyebrow: "Online booking",
    heroBody:
      "Choose date, party size and time first. Contact details come after.",
    privacyTitle: "Privacy and consent",
    privacyConsent:
      "I have read the privacy policy and authorize the processing of my data for booking management or event request handling.",
    privacyRequired: "You must accept the privacy consent to continue.",
    privacyLinkLabel: "Privacy policy",
    finalStepTitle: "Final step",
    finalStepHint:
      "Review your details and send the request. We will contact you if confirmation is needed.",
    eventModeBadge: "Event request",
    serviceModeBadge: "Table reservation",
    mapCardTitle: "How to reach us",
    slotRemaining: "seats left",
    slotFull: "Full",
    yourDetails: "Your details",
    guestNotes: "Additional requests",
    usefulInfo: "Useful information",
    reservationFlow: "Book in a few steps",
    reservationFlowBody:
      "Choose date, party size and time first. Contact details come after.",
    selected: "Selected",
    openingHours: "Opening hours",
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
    close: "Cerrar",
    recap: "Resumen",
    notifyTitle: "Recibe también una notificación",
    notifyHint:
      "WhatsApp abre el chat del restaurante: pulsa “Enviar”. Telegram abre el bot: pulsa “Start”.",
    notifyTelegram: "Telegram",
    notifyWhatsApp: "WhatsApp",
    notifyEmail: "Email",
    copyQrLink: "Copiar enlace QR",
    openQrLink: "Abrir QR",
    bookingType: "Tipo de reserva",
    bookingReservation: "Reserva",
    bookingEvent: "Evento",
    eventType: "Tipo de evento",
    eventTypePlaceholder: "Ej. cumpleaños, graduación…",
    quoteBannerTitle: "Solicitud de presupuesto",
    quoteBannerHint: "(la confirmación la da el restaurante)",
    loadingTimes: "Cargando horarios…",
    customType: "Tipo personalizado",
    poweredBy: "Powered by",
    heroEyebrow: "Reserva online",
    heroBody:
      "Primero elige fecha, personas y hora. Los datos de contacto vienen después.",
    privacyTitle: "Privacidad y consentimiento",
    privacyConsent:
      "Declaro haber leído la política de privacidad y autorizo el tratamiento de mis datos para gestionar la reserva o la solicitud del evento.",
    privacyRequired: "Debes aceptar el consentimiento de privacidad para continuar.",
    privacyLinkLabel: "Política de privacidad",
    finalStepTitle: "Último paso",
    finalStepHint:
      "Revisa los datos y envía la solicitud. Te contactaremos si hace falta confirmación.",
    eventModeBadge: "Solicitud de evento",
    serviceModeBadge: "Reserva de mesa",
    mapCardTitle: "Cómo llegar",
    slotRemaining: "plazas libres",
    slotFull: "Completo",
    yourDetails: "Tus datos",
    guestNotes: "Solicitudes adicionales",
    usefulInfo: "Información útil",
    reservationFlow: "Reserva en pocos pasos",
    reservationFlowBody:
      "Primero elige fecha, personas y hora. Los datos de contacto vienen después.",
    selected: "Seleccionado",
    openingHours: "Horario",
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
    close: "Fermer",
    recap: "Récapitulatif",
    notifyTitle: "Recevez aussi une notification",
    notifyHint:
      "WhatsApp ouvre le chat du restaurant: appuyez sur “Envoyer”. Telegram ouvre le bot: appuyez sur “Start”.",
    notifyTelegram: "Telegram",
    notifyWhatsApp: "WhatsApp",
    notifyEmail: "Email",
    copyQrLink: "Copier le lien QR",
    openQrLink: "Ouvrir QR",
    bookingType: "Type de réservation",
    bookingReservation: "Réservation",
    bookingEvent: "Événement",
    eventType: "Type d'événement",
    eventTypePlaceholder: "Ex. anniversaire, remise de diplôme…",
    quoteBannerTitle: "Demande de devis",
    quoteBannerHint: "(confirmation donnée par le restaurant)",
    loadingTimes: "Chargement des horaires…",
    customType: "Type personnalisé",
    poweredBy: "Powered by",
    heroEyebrow: "Réservation en ligne",
    heroBody:
      "Choisissez d’abord la date, le nombre de personnes et l’heure. Les coordonnées viennent ensuite.",
    privacyTitle: "Confidentialité et consentement",
    privacyConsent:
      "Je déclare avoir lu la politique de confidentialité et j’autorise le traitement de mes données pour la gestion de la réservation ou de la demande d’événement.",
    privacyRequired: "Vous devez accepter le consentement de confidentialité pour continuer.",
    privacyLinkLabel: "Politique de confidentialité",
    finalStepTitle: "Dernière étape",
    finalStepHint:
      "Vérifiez les informations et envoyez la demande. Nous vous contacterons si une confirmation est nécessaire.",
    eventModeBadge: "Demande d’événement",
    serviceModeBadge: "Réservation de table",
    mapCardTitle: "Comment nous rejoindre",
    slotRemaining: "places restantes",
    slotFull: "Complet",
    yourDetails: "Vos informations",
    guestNotes: "Demandes supplémentaires",
    usefulInfo: "Informations utiles",
    reservationFlow: "Réservez en quelques étapes",
    reservationFlowBody:
      "Choisissez d’abord la date, le nombre de personnes et l’heure. Les coordonnées viennent ensuite.",
    selected: "Sélectionné",
    openingHours: "Horaires",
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
    close: "Schließen",
    recap: "Übersicht",
    notifyTitle: "Erhalte auch eine Benachrichtigung",
    notifyHint:
      "WhatsApp öffnet den Chat des Restaurants: „Senden“ drücken. Telegram öffnet den Bot: „Start“ drücken.",
    notifyTelegram: "Telegram",
    notifyWhatsApp: "WhatsApp",
    notifyEmail: "Email",
    copyQrLink: "QR-Link kopieren",
    openQrLink: "QR öffnen",
    bookingType: "Buchungstyp",
    bookingReservation: "Reservierung",
    bookingEvent: "Event",
    eventType: "Event-Typ",
    eventTypePlaceholder: "z.B. Geburtstag, Abschluss…",
    quoteBannerTitle: "Angebotsanfrage",
    quoteBannerHint: "(Bestätigung durch das Restaurant)",
    loadingTimes: "Zeiten werden geladen…",
    customType: "Benutzerdefiniert",
    poweredBy: "Powered by",
    heroEyebrow: "Online-Reservierung",
    heroBody:
      "Wähle zuerst Datum, Personenzahl und Uhrzeit. Die Kontaktdaten kommen danach.",
    privacyTitle: "Datenschutz und Einwilligung",
    privacyConsent:
      "Ich bestätige, die Datenschutzerklärung gelesen zu haben und stimme der Verarbeitung meiner Daten zur Verwaltung der Reservierung oder Eventanfrage zu.",
    privacyRequired: "Du musst der Datenschutzeinwilligung zustimmen, um fortzufahren.",
    privacyLinkLabel: "Datenschutzerklärung",
    finalStepTitle: "Letzter Schritt",
    finalStepHint:
      "Prüfe deine Angaben und sende die Anfrage. Wir melden uns, falls eine Bestätigung nötig ist.",
    eventModeBadge: "Eventanfrage",
    serviceModeBadge: "Tischreservierung",
    mapCardTitle: "So findest du uns",
    slotRemaining: "freie Plätze",
    slotFull: "Voll",
    yourDetails: "Deine Daten",
    guestNotes: "Zusätzliche Wünsche",
    usefulInfo: "Nützliche Informationen",
    reservationFlow: "In wenigen Schritten reservieren",
    reservationFlowBody:
      "Wähle zuerst Datum, Personenzahl und Uhrzeit. Die Kontaktdaten kommen danach.",
    selected: "Ausgewählt",
    openingHours: "Öffnungszeiten",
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
    close: "Fechar",
    recap: "Resumo",
    notifyTitle: "Receba também uma notificação",
    notifyHint:
      "WhatsApp abre o chat do restaurante: pressione “Enviar”. Telegram abre o bot: pressione “Start”.",
    notifyTelegram: "Telegram",
    notifyWhatsApp: "WhatsApp",
    notifyEmail: "Email",
    copyQrLink: "Copiar link do QR",
    openQrLink: "Abrir QR",
    bookingType: "Tipo de reserva",
    bookingReservation: "Reserva",
    bookingEvent: "Evento",
    eventType: "Tipo de evento",
    eventTypePlaceholder: "Ex. aniversário, formatura…",
    quoteBannerTitle: "Pedido de orçamento",
    quoteBannerHint: "(confirmação pelo restaurante)",
    loadingTimes: "Carregando horários…",
    customType: "Tipo personalizado",
    poweredBy: "Powered by",
    heroEyebrow: "Reserva online",
    heroBody:
      "Escolha primeiro a data, pessoas e horário. Os dados de contato vêm depois.",
    privacyTitle: "Privacidade e consentimento",
    privacyConsent:
      "Declaro que li a política de privacidade e autorizo o tratamento dos meus dados para gerenciar a reserva ou o pedido do evento.",
    privacyRequired: "Você precisa aceitar o consentimento de privacidade para continuar.",
    privacyLinkLabel: "Política de privacidade",
    finalStepTitle: "Último passo",
    finalStepHint:
      "Revise os dados e envie o pedido. Entraremos em contato se for necessária uma confirmação.",
    eventModeBadge: "Pedido de evento",
    serviceModeBadge: "Reserva de mesa",
    mapCardTitle: "Como chegar",
    slotRemaining: "lugares restantes",
    slotFull: "Lotado",
    yourDetails: "Seus dados",
    guestNotes: "Pedidos adicionais",
    usefulInfo: "Informações úteis",
    reservationFlow: "Reserve em poucos passos",
    reservationFlowBody:
      "Escolha primeiro a data, pessoas e horário. Os dados de contato vêm depois.",
    selected: "Selecionado",
    openingHours: "Horário",
  },
};

type PublicArea = {
  id: string;
  name: string;
  public_visible?: boolean | null;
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
  privacy_policy_url?: string | null;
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

type PublicAreasResponse = {
  ok?: boolean;
  areas?: PublicArea[];
  error?: string;
};

function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function WepaxWordmark({ compact = false }: { compact?: boolean }) {
  return (
    <div className={cn("flex items-center", compact ? "gap-2.5" : "gap-3")}>
      <div
        className={cn(
          "relative overflow-hidden rounded-full border border-white/14 bg-[linear-gradient(180deg,rgba(255,255,255,0.10),rgba(255,255,255,0.02))]",
          compact ? "h-8 w-8" : "h-9 w-9",
        )}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.18),transparent_45%)]" />
        <div className="absolute inset-0 flex items-center justify-center text-white">
          <div className={cn("relative", compact ? "h-5 w-5" : "h-6 w-6")}>
            <span
              className={cn(
                "absolute left-0 leading-none text-white/95",
                compact ? "top-[2px] text-[14px]" : "top-[2px] text-[16px]",
              )}
              style={{
                fontFamily:
                  'ui-serif, "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif',
              }}
            >
              W
            </span>
            <span
              className={cn(
                "absolute left-[6px] top-0 leading-none text-white/98",
                compact ? "text-[18px]" : "text-[20px]",
              )}
              style={{
                fontFamily:
                  'ui-serif, "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif',
              }}
            >
              X
            </span>
          </div>
        </div>
      </div>

      <div className="leading-none">
        <div
          className={cn(
            "text-white/96",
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
            "mt-1 uppercase tracking-[0.26em] text-white/38",
            compact ? "text-[7px]" : "text-[7.5px]",
          )}
        >
          Hospitality OS
        </div>
      </div>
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

function buildEmailShareLink(subject: string, body: string) {
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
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
      ring: "ring-cyan-300/45",
      border: "border-cyan-300/20",
      bg: "bg-cyan-400/[0.12]",
      text: "text-cyan-50",
      dot: "bg-cyan-300",
    },
    {
      ring: "ring-violet-300/45",
      border: "border-violet-300/20",
      bg: "bg-violet-400/[0.12]",
      text: "text-violet-50",
      dot: "bg-violet-300",
    },
    {
      ring: "ring-amber-300/45",
      border: "border-amber-300/20",
      bg: "bg-amber-400/[0.12]",
      text: "text-amber-50",
      dot: "bg-amber-300",
    },
    {
      ring: "ring-emerald-300/45",
      border: "border-emerald-300/20",
      bg: "bg-emerald-400/[0.12]",
      text: "text-emerald-50",
      dot: "bg-emerald-300",
    },
  ];
  return presets[index % presets.length];
}

function sectionEyebrowClass() {
  return "text-[10px] font-semibold uppercase tracking-[0.24em] text-white/40";
}

function formLabelClass() {
  return "mb-2 block text-[10px] font-semibold uppercase tracking-[0.24em] text-white/46";
}

function inputClass() {
  return "h-13 w-full rounded-[1.05rem] border border-white/8 bg-white/[0.035] px-4 text-[15px] text-white/92 outline-none transition placeholder:text-white/28 focus:border-white/14 focus:bg-white/[0.05] focus:ring-2 focus:ring-white/8 sm:h-14";
}

function textareaClass() {
  return "w-full resize-none rounded-[1.05rem] border border-white/8 bg-white/[0.035] px-4 py-3 text-[15px] text-white/92 outline-none transition placeholder:text-white/28 focus:border-white/14 focus:bg-white/[0.05] focus:ring-2 focus:ring-white/8";
}

function isPublicArea(area: PublicArea) {
  return area.public_visible !== false;
}

function StepShell({
  number,
  title,
  subtitle,
  children,
}: {
  number: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[1.35rem] border border-white/7 bg-[linear-gradient(180deg,rgba(255,255,255,0.045),rgba(255,255,255,0.02))] p-4 sm:p-5 lg:p-6">
      <div className="flex items-start gap-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-[11px] font-semibold tracking-[0.18em] text-white/72">
          {number}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-[1.05rem] font-semibold tracking-tight text-white sm:text-[1.1rem]">
            {title}
          </h3>
          {subtitle ? (
            <p className="mt-1 text-sm leading-6 text-white/56">{subtitle}</p>
          ) : null}
          <div className="mt-4">{children}</div>
        </div>
      </div>
    </section>
  );
}

function InfoCard({
  icon,
  title,
  body,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-[1.2rem] border border-white/6 bg-white/[0.025] p-4 sm:p-5">
      <div className="flex items-center gap-2 text-white/72">{icon}</div>
      <div className="mt-3 text-sm font-semibold text-white/92">{title}</div>
      <div className="mt-2 text-sm leading-6 text-white/62">{body}</div>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export default function PublicRestaurantClient({ slug }: { slug: string }) {
  const [lang, setLang] = useState<Lang>("it");
  const t = T[lang];

  const [restaurant, setRestaurant] = useState<RestaurantPublic | null>(null);
  const [, setLoadingRestaurant] = useState(true);

  const [allAreas, setAllAreas] = useState<PublicArea[]>([]);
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
  const [consentPrivacy, setConsentPrivacy] = useState(false);
  const [consentMarketing, setConsentMarketing] = useState(false);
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

  const privacyUrl = useMemo(() => {
    return (
      pickString(
        restaurant?.privacy_policy_url,
        (meta as any)?.privacy_policy_url,
        (meta as any)?.privacy_url,
      ) || "/privacy"
    );
  }, [restaurant?.privacy_policy_url, meta]);

  const marketingConsentLabel = useMemo(() => {
    const copy: Record<Lang, string> = {
      it: "Acconsento a ricevere aggiornamenti e comunicazioni commerciali dal locale. Consenso facoltativo.",
      en: "I agree to receive updates and marketing communications from the venue. Optional consent.",
      es: "Acepto recibir novedades y comunicaciones comerciales del local. Consentimiento opcional.",
      fr: "J’accepte de recevoir des mises a jour et des communications commerciales du lieu. Consentement facultatif.",
      de: "Ich stimme zu, Updates und Marketing-Mitteilungen des Lokals zu erhalten. Zustimmung optional.",
      "pt-BR":
        "Concordo em receber novidades e comunicacoes promocionais do local. Consentimento opcional.",
    };
    return copy[lang];
  }, [lang]);

  const selectableAreas = useMemo(() => {
    return allAreas.filter(isPublicArea);
  }, [allAreas]);

  const areaRequired = useMemo(
    () => (selectableAreas?.length || 0) > 0,
    [selectableAreas],
  );

  const areaName = useMemo(
    () => allAreas.find((a) => a.id === areaId)?.name || "",
    [allAreas, areaId],
  );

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
        const list = Array.isArray(j?.areas) ? j.areas : [];

        if (!alive) return;
        setAllAreas(list);
      } catch (e: any) {
        console.error("fetch areas error", e);
        if (!alive) return;
        setAllAreas([]);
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
  }, [slug]);

  useEffect(() => {
    if (selectableAreas.length === 0) {
      setAreaId("");
      return;
    }

    const stillValid = selectableAreas.some((x) => x.id === areaId);
    if (!stillValid) setAreaId(selectableAreas[0].id);
  }, [selectableAreas, areaId]);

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

  const canSubmit = useMemo(() => {
    if (!date || !time) return false;
    if (!name.trim() || !phone.trim()) return false;
    if (!consentPrivacy) return false;
    if (areaRequired && !areaId) return false;

    if (bookingMode === "event") return true;

    if (!availability || availability.closed) return false;
    const slot = availability.slots.find((s) => s.time === time);
    if (!slot) return false;
    return slot.remaining >= pax;
  }, [
    date,
    time,
    name,
    phone,
    consentPrivacy,
    areaRequired,
    areaId,
    bookingMode,
    availability,
    pax,
  ]);

  const submit = async () => {
    setError("");
    setSuccess(null);
    setShowRecap(false);

    if (!name.trim() || !phone.trim() || !date || !time) {
      setError(t.required);
      return;
    }
    if (!consentPrivacy) {
      setError(t.privacyRequired);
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
          hp: honeypot || "",
          privacy_consent: consentPrivacy,
          marketing_consent: consentMarketing,
          area_id: areaId || null,
          area: areaName || null,
          lang,
          meta: {
            reservation_kind: "event",
            service_period: null,
            privacy_consent: consentPrivacy,
            marketing_consent: consentMarketing,
            area_id: areaId || null,
            area: areaName || null,
            event_type: et || null,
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
        privacy_consent: consentPrivacy,
        marketing_consent: consentMarketing,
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
    letterSpacing: "-0.03em",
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

  const selectedSlot = useMemo(
    () => availability?.slots?.find((s) => s.time === time) || null,
    [availability, time],
  );

  const modeBadge =
    bookingMode === "event" ? t.eventModeBadge : t.serviceModeBadge;

  const eventRequestLabel = useMemo(() => {
    const selected = (eventTypeText || "").trim();
    return selected || t.quoteBannerTitle;
  }, [eventTypeText, t.quoteBannerTitle]);

  const shareSubject = useMemo(
    () =>
      `${effectiveName} · ${
        bookingMode === "event" ? t.bookingEvent : t.bookingReservation
      }`,
    [effectiveName, bookingMode, t.bookingEvent, t.bookingReservation],
  );

  const shareBody = useMemo(() => {
    const qr = bookingMode === "service" ? buildCheckinQrLink(success?.id) : null;
    return (
      `Ciao!\n` +
      `Ho appena inviato una richiesta per ${effectiveName}.\n` +
      `Tipo: ${bookingMode === "event" ? "EVENTO" : "PRENOTAZIONE"}\n` +
      `Codice: ${success?.id || ""}\n` +
      `Data: ${date}\n` +
      `Ora: ${time}\n` +
      `Persone: ${pax}\n` +
      (bookingMode === "event" && eventTypeText?.trim()
        ? `Evento: ${eventTypeText.trim()}\n`
        : "") +
      (areaName ? `Area: ${areaName}\n` : "") +
      (qr ? `QR: ${qr}\n` : "")
    );
  }, [
    effectiveName,
    bookingMode,
    success?.id,
    date,
    time,
    pax,
    eventTypeText,
    areaName,
  ]);

  const summaryRows = [
    {
      label: t.bookingType,
      value:
        bookingMode === "event" ? t.bookingEvent : t.bookingReservation,
    },
    {
      label: t.pickDate,
      value: date || "—",
    },
    {
      label: t.pickTime,
      value: time || "—",
    },
    {
      label: t.people,
      value: String(pax),
    },
    {
      label: t.area,
      value: areaName || "—",
    },
  ];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#04070d] text-white">
      <div className="absolute inset-0">
        {restaurant?.cover_url ? (
          <div className="absolute inset-0 opacity-[0.11]" style={coverStyle} />
        ) : null}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(111,180,255,0.12),transparent_22%),radial-gradient(circle_at_top_right,rgba(176,145,255,0.08),transparent_24%),linear-gradient(180deg,#03050a_0%,#07111a_45%,#04070d_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(3,5,10,0.08),rgba(3,5,10,0.76)_28%,rgba(3,5,10,0.95)_100%)]" />
      </div>

      {showRecap ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 px-4 backdrop-blur-md">
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-auto rounded-[1.6rem] border border-white/10 bg-[linear-gradient(180deg,rgba(16,20,29,0.98),rgba(8,11,19,0.98))] p-5 shadow-[0_34px_120px_rgba(0,0,0,0.58)] sm:p-8">
            <button
              onClick={() => setShowRecap(false)}
              className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/[0.05] transition hover:bg-white/[0.09]"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-400/[0.10] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-100">
                <CheckCircle2 className="h-4 w-4" />
                {t.successTitle}
              </div>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                {t.recap}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-7 text-white/62">
                {t.successBody}
              </p>
            </div>

            <div className="rounded-[1.25rem] border border-white/7 bg-white/[0.03] p-4 sm:p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-[1rem] bg-black/20 px-4 py-3">
                  <div className="text-[11px] uppercase tracking-[0.22em] text-white/42">
                    ID
                  </div>
                  <div className="mt-1 font-mono text-white/92">
                    {success?.id || "—"}
                  </div>
                </div>

                {summaryRows.map((row) => (
                  <div
                    key={row.label}
                    className="rounded-[1rem] bg-black/20 px-4 py-3"
                  >
                    <div className="text-[11px] uppercase tracking-[0.22em] text-white/42">
                      {row.label}
                    </div>
                    <div className="mt-1 text-white/92">{row.value}</div>
                  </div>
                ))}

                {bookingMode === "service" ? (
                  <div className="rounded-[1rem] bg-black/20 px-4 py-3">
                    <div className="text-[11px] uppercase tracking-[0.22em] text-white/42">
                      {t.servicePeriod}
                    </div>
                    <div className="mt-1 text-white/92">
                      {servicePeriod === "lunch" ? t.lunch : t.dinner}
                    </div>
                  </div>
                ) : null}

                {bookingMode === "event" ? (
                  <div className="rounded-[1rem] bg-black/20 px-4 py-3">
                    <div className="text-[11px] uppercase tracking-[0.22em] text-white/42">
                      {t.eventType}
                    </div>
                    <div className="mt-1 text-white/92">
                      {eventTypeText?.trim() || "—"}
                    </div>
                  </div>
                ) : null}

                <div className="rounded-[1rem] bg-black/20 px-4 py-3">
                  <div className="text-[11px] uppercase tracking-[0.22em] text-white/42">
                    {t.name}
                  </div>
                  <div className="mt-1 text-white/92">{name || "—"}</div>
                </div>

                <div className="rounded-[1rem] bg-black/20 px-4 py-3">
                  <div className="text-[11px] uppercase tracking-[0.22em] text-white/42">
                    {t.phone}
                  </div>
                  <div className="mt-1 text-white/92">
                    {phone} {email ? `• ${email}` : ""}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-[1.25rem] border border-white/7 bg-white/[0.03] p-4 sm:p-5">
              <div className="text-sm font-semibold text-white/92">
                {t.notifyTitle}
              </div>
              <div className="mt-1 text-xs leading-6 text-white/55">
                {t.notifyHint}
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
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
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-[1rem] bg-white/[0.05] px-4 text-sm font-semibold text-white/90 transition hover:bg-white/[0.08]"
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
                    className="inline-flex h-12 cursor-not-allowed items-center justify-center gap-2 rounded-[1rem] bg-white/[0.03] px-4 text-sm font-semibold text-white/35"
                    title="Bot Telegram non configurato"
                    disabled
                  >
                    <MessageCircle className="h-4 w-4" />
                    {t.notifyTelegram}
                  </button>
                )}

                <a
                  href={
                    buildWhatsAppLink(
                      restaurant?.phone || null,
                      shareBody,
                      restaurant?.country || null,
                    ) || "#"
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-[1rem] bg-[linear-gradient(180deg,rgba(255,255,255,0.10),rgba(255,255,255,0.04))] px-4 text-sm font-semibold text-white transition hover:bg-[linear-gradient(180deg,rgba(255,255,255,0.14),rgba(255,255,255,0.06))]"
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

                <a
                  href={buildEmailShareLink(shareSubject, shareBody)}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-[1rem] bg-white/[0.05] px-4 text-sm font-semibold text-white/90 transition hover:bg-white/[0.08]"
                >
                  <Mail className="h-4 w-4" />
                  {t.notifyEmail}
                </a>
              </div>

              {bookingMode === "service" ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  <a
                    href={buildCheckinQrLink(success?.id) || "#"}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-white/[0.04] px-4 text-xs font-semibold text-white/82 transition hover:bg-white/[0.08]"
                    onClick={(e) => {
                      if (!success?.id) e.preventDefault();
                    }}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {t.openQrLink}
                  </a>
                  <button
                    type="button"
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-white/[0.04] px-4 text-xs font-semibold text-white/82 transition hover:bg-white/[0.08]"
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

              {!!toast ? (
                <div className="mt-3 text-xs text-white/68">{toast}</div>
              ) : null}
            </div>

            <button
              onClick={() => setShowRecap(false)}
              className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-[1rem] bg-white/[0.05] px-4 text-sm font-semibold text-white/92 transition hover:bg-white/[0.09]"
            >
              {t.close}
            </button>
          </div>
        </div>
      ) : null}

      <header className="relative z-10 border-b border-white/8 bg-black/20 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-[1040px] items-center justify-between px-4 py-3 sm:px-6">
          <WepaxWordmark />
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as Lang)}
            className="h-10 rounded-full border border-white/8 bg-white/[0.04] px-3 text-xs text-white/90 outline-none transition hover:bg-white/[0.06] sm:h-11 sm:px-4 sm:text-sm"
          >
            {LANGS.map((l) => (
              <option key={l.key} value={l.key}>
                {l.flag} {l.label}
              </option>
            ))}
          </select>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-[1040px] px-4 pb-14 pt-6 sm:px-6 sm:pt-8">
        <section className="relative overflow-hidden rounded-[1.8rem] border border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.045),rgba(255,255,255,0.015))]">
          {restaurant?.cover_url ? (
            <div className="absolute inset-0 opacity-[0.18]" style={coverStyle} />
          ) : null}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,12,18,0.38),rgba(8,12,18,0.86))]" />

          <div className="relative z-10 px-5 py-8 sm:px-8 sm:py-10 lg:px-10 lg:py-12">
            <div className="mx-auto max-w-[760px] text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/68">
                <Sparkles className="h-3.5 w-3.5 text-white/60" />
                {t.heroEyebrow}
              </div>

              {restaurant?.logo_url ? (
                <div className="mx-auto mt-5 flex justify-center">
                  <div className="relative h-[110px] w-full max-w-[360px] overflow-hidden rounded-[1.2rem] border border-white/10 bg-white/[0.04] sm:h-[130px]">
                    <Image
                      src={restaurant.logo_url}
                      alt={`${restaurant.name} logo`}
                      fill
                      sizes="(max-width: 768px) 80vw, 360px"
                      className="object-contain object-center p-4"
                      priority
                      unoptimized
                    />
                  </div>
                </div>
              ) : null}

              {venueType && !restaurant?.logo_url ? (
                <div className="mt-6 text-[10px] uppercase tracking-[0.30em] text-white/46">
                  {venueType}
                </div>
              ) : null}

              <h1
                className="mt-5 text-[2.35rem] font-semibold leading-[0.98] tracking-tight text-white sm:text-[3rem] lg:text-[3.5rem]"
                style={brandNameStyle}
              >
                {effectiveName}
              </h1>

              <p className="mt-4 text-[15px] leading-7 text-white/66 sm:text-[16px]">
                {tagline || restaurant?.public_hours_note || t.heroBody}
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <span className="inline-flex items-center rounded-full border border-white/8 bg-white/[0.05] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/70">
                  {modeBadge}
                </span>
                {venueType ? (
                  <span className="inline-flex items-center rounded-full border border-white/8 bg-white/[0.05] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/58">
                    {venueType}
                  </span>
                ) : null}
                {restaurant?.public_hours_note ? (
                  <span className="inline-flex items-center rounded-full border border-white/8 bg-white/[0.05] px-3 py-1.5 text-[11px] font-medium text-white/62">
                    {restaurant.public_hours_note}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-[1.8rem] border border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.055),rgba(255,255,255,0.02))] shadow-[0_28px_90px_rgba(0,0,0,0.34)]">
          <div className="px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/6 pb-5 sm:pb-6">
              <div className="max-w-3xl">
                <div className={sectionEyebrowClass()}>{t.reservationFlow}</div>
                <h2 className="mt-3 text-[2rem] font-semibold tracking-tight text-white sm:text-[2.4rem]">
                  {bookingMode === "event" ? t.quoteBannerTitle : t.book}
                </h2>
                <p className="mt-3 max-w-2xl text-[15px] leading-7 text-white/60">
                  {t.reservationFlowBody}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {loadingAvail ? (
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/8 bg-white/[0.045] px-3 py-2 text-xs text-white/56">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {t.loadingTimes}
                  </div>
                ) : null}
                {selectedSlot && bookingMode === "service" ? (
                  <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/28 bg-cyan-400/[0.10] px-3 py-2 text-xs font-medium text-cyan-50">
                    <Clock3 className="h-3.5 w-3.5" />
                    {selectedSlot.remaining > 0
                      ? `${selectedSlot.remaining} ${t.slotRemaining}`
                      : t.slotFull}
                  </div>
                ) : null}
              </div>
            </div>

            {error ? (
              <div className="mt-5 flex gap-3 rounded-[1rem] border border-red-400/18 bg-red-400/[0.08] p-4 text-sm text-red-100">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            <div className="mt-6 space-y-5 sm:space-y-6">
              <StepShell
                number="01"
                title={t.bookingType}
                subtitle={t.booking === t.book ? t.reservationFlowBody : t.heroBody}
              >
                <div className="grid gap-3 md:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setBookingMode("service")}
                    className={cn(
                      "group rounded-[1.15rem] border px-4 py-4 text-left transition sm:px-5 sm:py-5",
                      bookingMode === "service"
                        ? "border-cyan-300/28 bg-cyan-400/[0.12] text-cyan-50 ring-1 ring-cyan-300/35"
                        : "border-white/8 bg-white/[0.03] text-white/86 hover:bg-white/[0.05]",
                    )}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="text-[1rem] font-semibold">
                          {t.bookingReservation}
                        </div>
                        <div className="mt-1 text-sm leading-6 text-white/54">
                          Tavolo confermabile in un flusso rapido e chiaro.
                        </div>
                      </div>
                      <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-white/34 transition group-hover:text-white/58" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setBookingMode("event")}
                    className={cn(
                      "group rounded-[1.15rem] border px-4 py-4 text-left transition sm:px-5 sm:py-5",
                      bookingMode === "event"
                        ? "border-violet-300/28 bg-violet-400/[0.12] text-violet-50 ring-1 ring-violet-300/35"
                        : "border-white/8 bg-white/[0.03] text-white/86 hover:bg-white/[0.05]",
                    )}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="text-[1rem] font-semibold">
                          {t.bookingEvent}
                        </div>
                        <div className="mt-1 text-sm leading-6 text-white/54">
                          Richiesta dedicata con preventivo e conferma del locale.
                        </div>
                      </div>
                      <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-white/34 transition group-hover:text-white/58" />
                    </div>
                  </button>
                </div>
              </StepShell>

              <StepShell
                number="02"
                title={`${t.pickDate} · ${t.pickTime}`}
                subtitle="Scegli prima il giorno, poi il momento del servizio e infine l'orario."
              >
                <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
                  <div className="space-y-4">
                    <div>
                      <label className={formLabelClass()}>{t.pickDate}</label>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className={inputClass()}
                      />
                    </div>

                    <div>
                      <label className={formLabelClass()}>
                        {bookingMode === "service"
                          ? t.servicePeriod
                          : t.quoteBannerTitle}
                      </label>

                      {bookingMode === "service" ? (
                        <div className="grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => setServicePeriod("lunch")}
                            className={cn(
                              "h-12 rounded-full border text-sm font-semibold transition",
                              servicePeriod === "lunch"
                                ? "border-cyan-300/28 bg-cyan-400/[0.12] text-cyan-50 ring-1 ring-cyan-300/35"
                                : "border-white/8 bg-white/[0.03] text-white/74 hover:bg-white/[0.05]",
                            )}
                          >
                            {t.lunch}
                          </button>

                          <button
                            type="button"
                            onClick={() => setServicePeriod("dinner")}
                            className={cn(
                              "h-12 rounded-full border text-sm font-semibold transition",
                              servicePeriod === "dinner"
                                ? "border-cyan-300/28 bg-cyan-400/[0.12] text-cyan-50 ring-1 ring-cyan-300/35"
                                : "border-white/8 bg-white/[0.03] text-white/74 hover:bg-white/[0.05]",
                            )}
                          >
                            {t.dinner}
                          </button>
                        </div>
                      ) : (
                        <div className="rounded-[1.05rem] border border-white/8 bg-white/[0.03] px-4 py-4">
                          <div className="text-sm font-semibold text-white/92">
                            {eventRequestLabel}
                          </div>
                          <div className="mt-1 text-xs text-white/56">
                            {eventTypeText?.trim() ? t.selected : t.quoteBannerHint}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className={formLabelClass()}>{t.pickTime}</label>

                    {availability?.closed ? (
                      <div className="rounded-[1.05rem] border border-orange-300/16 bg-orange-300/[0.09] p-4 text-sm text-orange-100/90">
                        {t.closed}
                      </div>
                    ) : null}

                    {!availability?.closed &&
                    (availability?.slots?.length || 0) === 0 ? (
                      <div className="rounded-[1.05rem] border border-orange-300/16 bg-orange-300/[0.09] p-4 text-sm text-orange-100/90">
                        {t.noSlots}
                      </div>
                    ) : null}

                    {!availability?.closed &&
                    (availability?.slots?.length || 0) > 0 ? (
                      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4">
                        {(availability?.slots ?? []).map((s) => {
                          const disabled = s.remaining <= 0 || s.remaining < pax;
                          const active = time === s.time;

                          return (
                            <button
                              key={s.time}
                              type="button"
                              onClick={() => setTime(s.time)}
                              disabled={disabled}
                              className={cn(
                                "rounded-[1rem] border px-3 py-3 text-left transition",
                                active
                                  ? "border-cyan-300/28 bg-cyan-400/[0.12] text-cyan-50 ring-1 ring-cyan-300/35"
                                  : "border-white/8 bg-white/[0.03] text-white/82 hover:bg-white/[0.05]",
                                disabled && "cursor-not-allowed opacity-35",
                              )}
                              title={disabled ? t.notEnough : ""}
                            >
                              <div className="text-[13px] font-semibold leading-none">
                                {s.time}
                              </div>
                              <div className="mt-1 text-[10px] text-white/56">
                                {s.remaining > 0
                                  ? `${s.remaining} ${t.slotRemaining}`
                                  : t.slotFull}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : null}

                    {!time ? (
                      <div className="mt-2 text-xs text-white/48">
                        {t.pickTimeHint}
                      </div>
                    ) : null}
                  </div>
                </div>
              </StepShell>

              <StepShell
                number="03"
                title={t.people}
                subtitle="Un conteggio pulito, con adulti e bambini separati e totale sempre visibile."
              >
                <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
                  <div className="grid gap-3">
                    <div className="rounded-[1.15rem] border border-white/8 bg-white/[0.03] p-4 sm:p-5">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="text-sm font-semibold text-white/92">
                            {t.adults}
                          </div>
                          <div className="mt-1 text-xs text-white/52">
                            {bookingMode === "event"
                              ? "Partecipanti principali"
                              : "Ospiti al tavolo"}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setAdults((v) => Math.max(1, (v || 0) - 1))}
                            className="grid h-10 w-10 place-items-center rounded-full border border-white/8 bg-white/[0.05] transition hover:bg-white/[0.09]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <div className="w-8 text-center text-lg font-semibold text-white">
                            {adults}
                          </div>
                          <button
                            type="button"
                            onClick={() => setAdults((v) => Math.min(50, (v || 0) + 1))}
                            className="grid h-10 w-10 place-items-center rounded-full border border-white/8 bg-white/[0.05] transition hover:bg-white/[0.09]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-[1.15rem] border border-white/8 bg-white/[0.03] p-4 sm:p-5">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="text-sm font-semibold text-white/92">
                            {t.children}
                          </div>
                          <div className="mt-1 text-xs text-white/52">
                            Bambini inclusi nella richiesta
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setChildren((v) => Math.max(0, (v || 0) - 1))
                            }
                            className="grid h-10 w-10 place-items-center rounded-full border border-white/8 bg-white/[0.05] transition hover:bg-white/[0.09]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <div className="w-8 text-center text-lg font-semibold text-white">
                            {children}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setChildren((v) => Math.min(50, (v || 0) + 1))
                            }
                            className="grid h-10 w-10 place-items-center rounded-full border border-white/8 bg-white/[0.05] transition hover:bg-white/[0.09]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[1.25rem] border border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.02))] p-5">
                    <div className={sectionEyebrowClass()}>{t.total}</div>
                    <div className="mt-3 text-5xl font-semibold tracking-tight text-white">
                      {pax}
                    </div>
                    <div className="mt-3 text-sm leading-6 text-white/60">
                      {bookingMode === "event"
                        ? "Numero complessivo indicativo per la richiesta evento."
                        : "Numero complessivo previsto per questa prenotazione."}
                    </div>
                  </div>
                </div>
              </StepShell>

              <StepShell
                number="04"
                title={t.area}
                subtitle="Mostriamo solo le aree pubbliche reali configurate dal locale."
              >
                {loadingAreas ? (
                  <div className="flex items-center gap-2 text-sm text-white/50">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading…
                  </div>
                ) : selectableAreas.length === 0 ? (
                  <div className="rounded-[1.05rem] border border-white/8 bg-white/[0.03] p-4 text-sm text-white/56">
                    {bookingMode === "event"
                      ? "Nessuna area pubblica disponibile."
                      : "Nessuna area configurata."}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2.5">
                    {selectableAreas.map((a, idx) => {
                      const acc = areaAccent(idx);
                      const active = areaId === a.id;

                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setAreaId(a.id)}
                          className={cn(
                            "inline-flex min-h-[42px] items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition",
                            active
                              ? `${acc.bg} ${acc.text} ${acc.border} ring-1 ${acc.ring}`
                              : "border-white/8 bg-white/[0.03] text-white/76 hover:bg-white/[0.05]",
                          )}
                        >
                          <span
                            className={cn(
                              "h-2 w-2 rounded-full",
                              active ? acc.dot : "bg-white/28",
                            )}
                          />
                          {a.name}
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectableAreas.length > 0 && !areaId ? (
                  <div className="mt-2 text-xs text-white/48">{t.pickArea}</div>
                ) : null}
              </StepShell>

              {bookingMode === "event" ? (
                <StepShell
                  number="05"
                  title={t.eventType}
                  subtitle="Seleziona una tipologia oppure scrivila liberamente."
                >
                  {(() => {
                    const selected = (eventTypeText || "").trim();
                    const isPreset =
                      !!selected && eventTypePresets.includes(selected);
                    const isCustom =
                      !!selected && !eventTypePresets.includes(selected);

                    return (
                      <div className="space-y-4">
                        <div className="flex flex-wrap gap-2.5">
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
                                className={cn(
                                  "inline-flex min-h-[42px] items-center justify-center rounded-full border px-4 py-2 text-xs font-semibold transition",
                                  active
                                    ? "border-violet-300/28 bg-violet-400/[0.12] text-violet-50 ring-1 ring-violet-300/35"
                                    : "border-white/8 bg-white/[0.03] text-white/76 hover:bg-white/[0.05]",
                                )}
                              >
                                {p}
                              </button>
                            );
                          })}
                        </div>

                        {isCustom ? (
                          <div className="text-[12px] text-white/52">
                            {t.customType}:{" "}
                            <span className="font-semibold text-white/82">
                              {selected}
                            </span>
                          </div>
                        ) : null}

                        {!selected || isPreset ? (
                          <input
                            value={isPreset ? "" : selected}
                            onChange={(e) => setEventTypeText(e.target.value)}
                            placeholder={t.eventTypePlaceholder}
                            className={inputClass()}
                          />
                        ) : null}
                      </div>
                    );
                  })()}
                </StepShell>
              ) : null}

              <StepShell
                number={bookingMode === "event" ? "06" : "05"}
                title={t.yourDetails}
                subtitle="Qui raccogliamo i contatti necessari per richiamarti o confermare."
              >
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className={formLabelClass()}>{t.name}</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={inputClass()}
                      placeholder="Mario Rossi"
                      autoComplete="name"
                    />
                  </div>

                  <div>
                    <label className={formLabelClass()}>{t.phone}</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className={inputClass()}
                      placeholder="+39 333 111 2222"
                      autoComplete="tel"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className={formLabelClass()}>{t.email}</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={inputClass()}
                      placeholder="mario@mail.com"
                      autoComplete="email"
                    />
                  </div>
                </div>
              </StepShell>

              <StepShell
                number={bookingMode === "event" ? "07" : "06"}
                title={t.guestNotes}
                subtitle="Aggiungi allergie, preferenze, ricorrenze o dettagli utili."
              >
                <div>
                  <label className={formLabelClass()}>{t.notes}</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={5}
                    className={textareaClass()}
                    placeholder={t.notesPh}
                  />
                </div>
              </StepShell>

              <StepShell
                number={bookingMode === "event" ? "08" : "07"}
                title={t.privacyTitle}
                subtitle="Un ultimo controllo, poi la richiesta parte."
              >
                <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
                  <div className="space-y-3 rounded-[1.1rem] border border-white/7 bg-white/[0.025] p-4 sm:p-5">
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={consentPrivacy}
                        onChange={(e) => setConsentPrivacy(e.target.checked)}
                        className="mt-1 h-4 w-4 rounded border-white/20 bg-black/20 text-cyan-400 focus:ring-cyan-400/40"
                      />
                      <span className="text-xs leading-6 text-white/68 sm:text-sm">
                        {t.privacyConsent}{" "}
                        <a
                          href={privacyUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-white hover:text-white/84"
                        >
                          {t.privacyLinkLabel}
                        </a>
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={consentMarketing}
                        onChange={(e) => setConsentMarketing(e.target.checked)}
                        className="mt-1 h-4 w-4 rounded border-white/20 bg-black/20 text-white focus:ring-white/25"
                      />
                      <span className="text-xs leading-6 text-white/58 sm:text-sm">
                        {marketingConsentLabel}
                      </span>
                    </label>
                  </div>

                  <div className="rounded-[1.15rem] border border-white/7 bg-[linear-gradient(180deg,rgba(255,255,255,0.055),rgba(255,255,255,0.02))] p-4 sm:p-5">
                    <div className={sectionEyebrowClass()}>{t.recap}</div>

                    <div className="mt-4 space-y-3">
                      {summaryRows.map((row) => (
                        <div
                          key={row.label}
                          className="flex items-start justify-between gap-3 border-b border-white/6 pb-3 last:border-b-0 last:pb-0"
                        >
                          <span className="text-xs uppercase tracking-[0.18em] text-white/38">
                            {row.label}
                          </span>
                          <span className="text-right text-sm font-medium text-white/88">
                            {row.value}
                          </span>
                        </div>
                      ))}

                      {bookingMode === "service" ? (
                        <div className="flex items-start justify-between gap-3 border-b border-white/6 pb-3">
                          <span className="text-xs uppercase tracking-[0.18em] text-white/38">
                            {t.servicePeriod}
                          </span>
                          <span className="text-right text-sm font-medium text-white/88">
                            {servicePeriod === "lunch" ? t.lunch : t.dinner}
                          </span>
                        </div>
                      ) : null}

                      {bookingMode === "event" ? (
                        <div className="flex items-start justify-between gap-3 border-b border-white/6 pb-3">
                          <span className="text-xs uppercase tracking-[0.18em] text-white/38">
                            {t.eventType}
                          </span>
                          <span className="text-right text-sm font-medium text-white/88">
                            {eventTypeText?.trim() || "—"}
                          </span>
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-5 text-sm leading-6 text-white/58">
                      {t.finalStepHint}
                    </div>

                    <button
                      onClick={submit}
                      disabled={!canSubmit || submitting}
                      className={cn(
                        "mt-5 inline-flex h-13 w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition",
                        canSubmit && !submitting
                          ? "bg-white text-[#09101c] shadow-[0_20px_52px_rgba(255,255,255,0.16)] hover:brightness-105"
                          : "cursor-not-allowed bg-white/[0.05] text-white/42",
                      )}
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          {t.submitting}
                        </>
                      ) : bookingMode === "event" ? (
                        <>
                          {t.submitEvent}
                          <ChevronRight className="h-4 w-4" />
                        </>
                      ) : (
                        <>
                          {t.submit}
                          <ChevronRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </StepShell>

              <input
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="pointer-events-none absolute left-[-10000px] top-auto h-0 w-0 overflow-hidden opacity-0"
              />
            </div>
          </div>
        </section>

        <section className="mt-6 space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <InfoCard
              icon={<Clock3 className="h-4 w-4" />}
              title={t.openingHours}
              body={restaurant?.public_hours_note || "—"}
            />

            <InfoCard
              icon={<PhoneCall className="h-4 w-4" />}
              title={t.phone}
              body={restaurant?.phone || "—"}
              action={
                <div className="flex flex-wrap gap-2">
                  {telHref ? (
                    <a
                      href={telHref}
                      className="inline-flex h-9 items-center justify-center rounded-full bg-white/[0.06] px-3.5 text-xs font-semibold text-white/86 transition hover:bg-white/[0.10]"
                    >
                      {t.call}
                    </a>
                  ) : null}
                  {waHref ? (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center justify-center rounded-full bg-white/[0.06] px-3.5 text-xs font-semibold text-white/86 transition hover:bg-white/[0.10]"
                    >
                      {t.whatsapp}
                    </a>
                  ) : null}
                </div>
              }
            />

            <InfoCard
              icon={<Mail className="h-4 w-4" />}
              title={t.email}
              body={restaurant?.email || "—"}
              action={
                mailHref ? (
                  <a
                    href={mailHref}
                    className="inline-flex h-9 items-center justify-center rounded-full bg-white/[0.06] px-3.5 text-xs font-semibold text-white/86 transition hover:bg-white/[0.10]"
                  >
                    {t.sendEmail}
                  </a>
                ) : null
              }
            />

            <InfoCard
              icon={<MapPin className="h-4 w-4" />}
              title={t.where}
              body={fullAddress || "—"}
              action={
                mapOpenUrl ? (
                  <a
                    href={mapOpenUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center justify-center rounded-full bg-white/[0.06] px-3.5 text-xs font-semibold text-white/86 transition hover:bg-white/[0.10]"
                  >
                    {t.openMaps}
                  </a>
                ) : null
              }
            />
          </div>

          <div className="overflow-hidden rounded-[1.5rem] border border-white/7 bg-white/[0.025]">
            <div className="border-b border-white/6 px-4 py-4 sm:px-5">
              <div className={sectionEyebrowClass()}>{t.mapCardTitle}</div>
              <div className="mt-2 text-sm text-white/58">{fullAddress || "—"}</div>
            </div>

            {mapEmbedUrl ? (
              <div className="bg-black/22">
                <iframe
                  src={mapEmbedUrl}
                  className="h-[320px] w-full md:h-[380px]"
                  style={{ border: "0" }}
                  allowFullScreen={true}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            ) : (
              <div className="px-4 py-8 text-sm text-white/52 sm:px-5">
                Mappa non disponibile
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/8 bg-black/18">
        <div className="mx-auto flex max-w-[1040px] items-center justify-between px-4 py-5 sm:px-6">
          <div className="text-[10px] uppercase tracking-[0.22em] text-white/26">
            {new Date().getFullYear()}
          </div>
          <div className="text-[10px] uppercase tracking-[0.22em] text-white/26">
            {t.poweredBy} WEPAX
          </div>
        </div>
      </footer>

      {success?.id ? (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-3 rounded-full bg-green-400/[0.12] px-4 py-3 text-green-50 shadow-[0_16px_42px_rgba(0,0,0,0.32)] backdrop-blur-xl">
          <CheckCircle2 className="h-5 w-5" />
          <div className="text-sm font-medium">{t.successTitle}</div>
        </div>
      ) : null}
    </div>
  );
}