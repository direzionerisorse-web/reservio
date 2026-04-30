"use client";

import type { CSSProperties, ReactNode } from "react";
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
  X,
  ChevronRight,
  Clock3,
  CalendarDays,
  MessageCircle,
  Users,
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
    name: "Nome e cognome",
    phone: "Telefono",
    email: "Email",
    notes: "Richieste",
    notesPh: "Allergie, preferenze, richieste particolari…",
    eventNotesPh:
      "Raccontaci che evento vuoi organizzare, numero indicativo di ospiti, esigenze, menu o richieste particolari…",
    submit: "Conferma prenotazione",
    submitEvent: "Invia richiesta evento",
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
    recap: "Riepilogo",
    notifyTitle: "Ricevi anche una notifica",
    notifyHint:
      "WhatsApp apre la chat del ristorante: premi “Invia”. Telegram apre il bot: premi “Start”.",
    notifyTelegram: "Telegram",
    notifyWhatsApp: "WhatsApp",
    notifyEmail: "Email",
    copyQrLink: "Copia link QR",
    openQrLink: "Apri QR",
    bookingType: "Cosa vuoi fare?",
    bookingReservation: "Prenotare un tavolo",
    bookingEvent: "Richiedere un evento",
    eventType: "Tipo evento",
    eventTypePlaceholder: "Compleanno, laurea, aziendale…",
    quoteBannerTitle: "Richiesta evento",
    quoteBannerHint:
      "Invia una richiesta: il locale ti ricontatterà con disponibilità e proposta.",
    loadingTimes: "Caricamento orari…",
    customType: "Tipologia personalizzata",
    poweredBy: "Powered by",
    heroEyebrow: "Prenotazione online",
    heroBody:
      "Prenota un tavolo o richiedi informazioni per un evento. Pochi passaggi, richiesta chiara, risposta dal locale.",
    privacyTitle: "Privacy e consenso",
    privacyConsent:
      "Dichiaro di aver letto l’informativa privacy e autorizzo il trattamento dei dati per la gestione della prenotazione o della richiesta evento.",
    privacyRequired: "Devi accettare il consenso privacy per continuare.",
    privacyLinkLabel: "Informativa privacy",
    finalStepTitle: "Ultimo passaggio",
    finalStepHint:
      "Controlla i dati e invia. Il locale ti contatterà se servirà una conferma.",
    eventModeBadge: "Evento",
    serviceModeBadge: "Tavolo",
    mapCardTitle: "Come raggiungerci",
    slotRemaining: "posti rimasti",
    slotFull: "Completo",
    yourDetails: "I tuoi dati",
    guestNotes: "Richieste aggiuntive",
    usefulInfo: "Informazioni utili",
    reservationFlow: "La tua richiesta",
    reservationFlowBody:
      "Scegli tavolo o evento.",
    selected: "Selezionato",
    openingHours: "Apertura",
    eventDescription: "Descrizione evento",
    optionalEmail: "Email opzionale",
    tableDetails: "Dettagli tavolo",
    eventDetails: "Dettagli evento",
    adultParticipants: "Partecipanti adulti",
    includedChildren: "Bambini inclusi",
    participants: "Partecipanti",
    covers: "Coperti",
    loadingAreas: "Caricamento aree…",
    noPublicAreas: "Nessuna area pubblica configurata.",
    reviewEventRequest: "Controlla richiesta evento",
    reviewReservation: "Controlla prenotazione",
    finalCheckTitle: "Controllo finale",
    finalCheckBody:
      "Dai un ultimo sguardo alla richiesta. Se tutto torna, la inviamo al locale.",
    confirmData: "Confermi questi dati?",
    edit: "Modifica",
    mapUnavailable: "Mappa non disponibile",
    termsLinkLabel: "Termini",
    successReservationTitle: "Prenotazione confermata",
    successReservationBody:
      "La prenotazione è stata registrata correttamente. Puoi conservare questo riepilogo o contattare il locale per eventuali modifiche.",
    successEventTitle: "Richiesta evento ricevuta",
    successEventBody:
      "Abbiamo ricevuto la tua richiesta evento. Il locale la valuterà e ti ricontatterà con disponibilità e dettagli.",
    requestTypeLabel: "Tipologia richiesta",
    requestTableValue: "Prenotazione tavolo",
    requestEventValue: "Richiesta evento",
    finalSafeHint:
      "Controlla gli ultimi dettagli prima dell'invio al locale.",
    emailRequiredForQr:
      "Inserisci la tua email: ti inviamo il riepilogo con il QR da presentareper il check-in.",
    emailForQrHint:
      "Per la prenotazione tavolo la mail è necessaria: riceverai riepilogo, QR da presentare per ilcheck-in e link per eventuali modifiche.",
    openCheckInQr: "Apri QR check-in",
    manageReservation: "Gestisci prenotazione",
    saveOnWhatsApp: "Salva riepilogo su WhatsApp",
    receiveOnTelegram: "Ricevi QR su Telegram",
    manualWhatsAppHint:
      "Si apre WhatsApp con il riepilogo già pronto: premi “Invia”.",
    telegramHint:
      "Telegram apre il bot: premi “Start” per ricevere il riepilogo, se configurato.",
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
    notes: "Requests",
    notesPh: "Allergies, preferences, special requests…",
    eventNotesPh:
      "Tell us about the event, estimated guests, needs, menu ideas or special requests…",
    submit: "Confirm booking",
    submitEvent: "Send event request",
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
    recap: "Summary",
    notifyTitle: "Get a free notification too",
    notifyHint:
      "WhatsApp opens the restaurant chat: press “Send”. Telegram opens the bot: press “Start”.",
    notifyTelegram: "Telegram",
    notifyWhatsApp: "WhatsApp",
    notifyEmail: "Email",
    copyQrLink: "Copy QR link",
    openQrLink: "Open QR",
    bookingType: "What would you like to do?",
    bookingReservation: "Book a table",
    bookingEvent: "Request an event",
    eventType: "Event type",
    eventTypePlaceholder: "Birthday, graduation, company event…",
    quoteBannerTitle: "Event request",
    quoteBannerHint:
      "Send a request: the venue will contact you with availability and proposal.",
    loadingTimes: "Loading times…",
    customType: "Custom type",
    poweredBy: "Powered by",
    heroEyebrow: "Online booking",
    heroBody:
      "Book a table or request information for an event. A few clear steps, then the venue replies.",
    privacyTitle: "Privacy and consent",
    privacyConsent:
      "I have read the privacy policy and authorize the processing of my data for booking management or event request handling.",
    privacyRequired: "You must accept the privacy consent to continue.",
    privacyLinkLabel: "Privacy policy",
    finalStepTitle: "Final step",
    finalStepHint:
      "Review your details and send. The venue will contact you if confirmation is needed.",
    eventModeBadge: "Event",
    serviceModeBadge: "Table",
    mapCardTitle: "How to reach us",
    slotRemaining: "seats left",
    slotFull: "Full",
    yourDetails: "Your details",
    guestNotes: "Additional requests",
    usefulInfo: "Useful information",
    reservationFlow: "Your request",
    reservationFlowBody:
      "Choose table or event. Times are grouped in one clean selector, without crowding the page.",
    selected: "Selected",
    openingHours: "Opening hours",
    eventDescription: "Event description",
    optionalEmail: "Optional email",
    tableDetails: "Table details",
    eventDetails: "Event details",
    adultParticipants: "Adult participants",
    includedChildren: "Children included",
    participants: "Participants",
    covers: "Covers",
    loadingAreas: "Loading areas…",
    noPublicAreas: "No public areas configured.",
    reviewEventRequest: "Review event request",
    reviewReservation: "Review reservation",
    finalCheckTitle: "Final check",
    finalCheckBody:
      "Take one last look at the request. If everything looks right, we will send it to the venue.",
    confirmData: "Do you confirm these details?",
    edit: "Edit",
    mapUnavailable: "Map not available",
    termsLinkLabel: "Terms",
    successReservationTitle: "Reservation received",
    successReservationBody:
      "Your request has been sent successfully. The venue will review it and contact you if confirmation is needed.",
    successEventTitle: "Event request received",
    successEventBody:
      "We have received your event request. The venue will review it and get back to you with availability and details.",
    requestTypeLabel: "Request type",
    requestTableValue: "Table reservation",
    requestEventValue: "Event request",
    finalSafeHint:
      "Please review the last details before sending your request to the venue.",
    emailRequiredForQr:
      "Enter your email: we will send the summary with the check-in QR code.",
    emailForQrHint:
      "For table bookings, email is required so you can receive the summary, check-in QR and management links.",
    openCheckInQr: "Open check-in QR",
    manageReservation: "Manage booking",
    saveOnWhatsApp: "Save summary on WhatsApp",
    receiveOnTelegram: "Receive QR on Telegram",
    manualWhatsAppHint:
      "WhatsApp opens with the summary ready: press “Send”.",
    telegramHint:
      "Telegram opens the bot: press “Start” to receive the summary, if configured.",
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
    notes: "Solicitudes",
    notesPh: "Alergias, preferencias, solicitudes especiales…",
    eventNotesPh:
      "Cuéntanos el evento, número estimado de invitados, necesidades, menú o solicitudes especiales…",
    submit: "Confirmar reserva",
    submitEvent: "Enviar solicitud de evento",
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
    bookingType: "¿Qué quieres hacer?",
    bookingReservation: "Reservar una mesa",
    bookingEvent: "Solicitar un evento",
    eventType: "Tipo de evento",
    eventTypePlaceholder: "Cumpleaños, graduación, empresa…",
    quoteBannerTitle: "Solicitud de evento",
    quoteBannerHint:
      "Envía una solicitud: el local te contactará con disponibilidad y propuesta.",
    loadingTimes: "Cargando horarios…",
    customType: "Tipo personalizado",
    poweredBy: "Powered by",
    heroEyebrow: "Reserva online",
    heroBody:
      "Reserva una mesa o solicita información para un evento. Pocos pasos claros y respuesta del local.",
    privacyTitle: "Privacidad y consentimiento",
    privacyConsent:
      "Declaro haber leído la política de privacidad y autorizo el tratamiento de mis datos para gestionar la reserva o la solicitud del evento.",
    privacyRequired:
      "Debes aceptar el consentimiento de privacidad para continuar.",
    privacyLinkLabel: "Política de privacidad",
    finalStepTitle: "Último paso",
    finalStepHint:
      "Revisa los datos y envía. El local te contactará si hace falta confirmación.",
    eventModeBadge: "Evento",
    serviceModeBadge: "Mesa",
    mapCardTitle: "Cómo llegar",
    slotRemaining: "plazas libres",
    slotFull: "Completo",
    yourDetails: "Tus datos",
    guestNotes: "Solicitudes adicionales",
    usefulInfo: "Información útil",
    reservationFlow: "Tu solicitud",
    reservationFlowBody:
      "Elige mesa o evento. Los horarios están agrupados en una selección limpia, sin llenar la página.",
    selected: "Seleccionado",
    openingHours: "Horario",
    eventDescription: "Descripción del evento",
    optionalEmail: "Email opcional",
    tableDetails: "Detalles mesa",
    eventDetails: "Detalles evento",
    adultParticipants: "Participantes adultos",
    includedChildren: "Niños incluidos",
    participants: "Participantes",
    covers: "Cubiertos",
    loadingAreas: "Cargando áreas…",
    noPublicAreas: "No hay áreas públicas configuradas.",
    reviewEventRequest: "Revisar solicitud de evento",
    reviewReservation: "Revisar reserva",
    finalCheckTitle: "Control final",
    finalCheckBody:
      "Dale un último vistazo a la solicitud. Si todo está correcto, la enviaremos al local.",
    confirmData: "¿Confirmas estos datos?",
    edit: "Modificar",
    mapUnavailable: "Mapa no disponible",
    termsLinkLabel: "Términos",
    successReservationTitle: "Reserva recibida",
    successReservationBody:
      "Tu solicitud se ha enviado correctamente. El local la revisará y te contactará si hace falta confirmación.",
    successEventTitle: "Solicitud de evento recibida",
    successEventBody:
      "Hemos recibido tu solicitud de evento. El local la revisará y volverá a contactarte con disponibilidad y detalles.",
    requestTypeLabel: "Tipo de solicitud",
    requestTableValue: "Reserva de mesa",
    requestEventValue: "Solicitud de evento",
    finalSafeHint:
      "Revisa los últimos detalles antes de enviar la solicitud al local.",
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
    notes: "Demandes",
    notesPh: "Allergies, préférences, demandes spéciales…",
    eventNotesPh:
      "Décrivez l’événement, le nombre estimé d’invités, les besoins, le menu ou les demandes spéciales…",
    submit: "Confirmer",
    submitEvent: "Envoyer la demande",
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
    bookingType: "Que souhaitez-vous faire ?",
    bookingReservation: "Réserver une table",
    bookingEvent: "Demander un événement",
    eventType: "Type d'événement",
    eventTypePlaceholder: "Anniversaire, diplôme, entreprise…",
    quoteBannerTitle: "Demande d’événement",
    quoteBannerHint:
      "Envoyez une demande: le lieu vous recontactera avec disponibilité et proposition.",
    loadingTimes: "Chargement des horaires…",
    customType: "Type personnalisé",
    poweredBy: "Powered by",
    heroEyebrow: "Réservation en ligne",
    heroBody:
      "Réservez une table ou demandez des informations pour un événement. Quelques étapes claires, puis le lieu répond.",
    privacyTitle: "Confidentialité et consentement",
    privacyConsent:
      "Je déclare avoir lu la politique de confidentialité et j’autorise le traitement de mes données pour la gestion de la réservation ou de la demande d’événement.",
    privacyRequired:
      "Vous devez accepter le consentement de confidentialité pour continuer.",
    privacyLinkLabel: "Politique de confidentialité",
    finalStepTitle: "Dernière étape",
    finalStepHint:
      "Vérifiez les informations et envoyez. Le lieu vous contactera si une confirmation est nécessaire.",
    eventModeBadge: "Événement",
    serviceModeBadge: "Table",
    mapCardTitle: "Comment nous rejoindre",
    slotRemaining: "places restantes",
    slotFull: "Complet",
    yourDetails: "Vos informations",
    guestNotes: "Demandes supplémentaires",
    usefulInfo: "Informations utiles",
    reservationFlow: "Votre demande",
    reservationFlowBody:
      "Choisissez table ou événement. Les horaires sont regroupés dans une sélection claire, sans encombrer la page.",
    selected: "Sélectionné",
    openingHours: "Horaires",
    eventDescription: "Description événement",
    optionalEmail: "Email optionnel",
    tableDetails: "Détails table",
    eventDetails: "Détails événement",
    adultParticipants: "Participants adultes",
    includedChildren: "Enfants inclus",
    participants: "Participants",
    covers: "Couverts",
    loadingAreas: "Chargement des espaces…",
    noPublicAreas: "Aucune zone publique configurée.",
    reviewEventRequest: "Vérifier la demande d’événement",
    reviewReservation: "Vérifier la réservation",
    finalCheckTitle: "Vérification finale",
    finalCheckBody:
      "Jetez un dernier coup d’œil à la demande. Si tout est correct, nous l’envoyons au lieu.",
    confirmData: "Confirmez-vous ces informations ?",
    edit: "Modifier",
    mapUnavailable: "Carte non disponible",
    termsLinkLabel: "Conditions",
    successReservationTitle: "Réservation reçue",
    successReservationBody:
      "Votre demande a bien été envoyée. Le lieu la vérifiera et vous contactera si une confirmation est nécessaire.",
    successEventTitle: "Demande d’événement reçue",
    successEventBody:
      "Nous avons reçu votre demande d’événement. Le lieu l’examinera et vous recontactera avec disponibilité et détails.",
    requestTypeLabel: "Type de demande",
    requestTableValue: "Réservation de table",
    requestEventValue: "Demande d’événement",
    finalSafeHint:
      "Vérifiez les derniers détails avant l’envoi de votre demande au lieu.",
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
    notes: "Wünsche",
    notesPh: "Allergien, Wünsche, besondere Anfragen…",
    eventNotesPh:
      "Beschreibe das Event, geschätzte Gästezahl, Wünsche, Menüideen oder besondere Anforderungen…",
    submit: "Bestätigen",
    submitEvent: "Eventanfrage senden",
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
    bookingType: "Was möchtest du tun?",
    bookingReservation: "Tisch reservieren",
    bookingEvent: "Event anfragen",
    eventType: "Event-Typ",
    eventTypePlaceholder: "Geburtstag, Abschluss, Firma…",
    quoteBannerTitle: "Eventanfrage",
    quoteBannerHint:
      "Sende eine Anfrage: Das Lokal meldet sich mit Verfügbarkeit und Vorschlag.",
    loadingTimes: "Zeiten werden geladen…",
    customType: "Benutzerdefiniert",
    poweredBy: "Powered by",
    heroEyebrow: "Online-Reservierung",
    heroBody:
      "Reserviere einen Tisch oder frage Informationen für ein Event an. Wenige klare Schritte, dann antwortet das Lokal.",
    privacyTitle: "Datenschutz und Einwilligung",
    privacyConsent:
      "Ich bestätige, die Datenschutzerklärung gelesen zu haben und stimme der Verarbeitung meiner Daten zur Verwaltung der Reservierung oder Eventanfrage zu.",
    privacyRequired:
      "Du musst der Datenschutzeinwilligung zustimmen, um fortzufahren.",
    privacyLinkLabel: "Datenschutzerklärung",
    finalStepTitle: "Letzter Schritt",
    finalStepHint:
      "Prüfe deine Angaben und sende. Das Lokal meldet sich, falls eine Bestätigung nötig ist.",
    eventModeBadge: "Event",
    serviceModeBadge: "Tisch",
    mapCardTitle: "So findest du uns",
    slotRemaining: "freie Plätze",
    slotFull: "Voll",
    yourDetails: "Deine Daten",
    guestNotes: "Zusätzliche Wünsche",
    usefulInfo: "Nützliche Informationen",
    reservationFlow: "Deine Anfrage",
    reservationFlowBody:
      "Wähle Tisch oder Event. Die Zeiten sind in einer klaren Auswahl gebündelt, ohne die Seite zu überladen.",
    selected: "Ausgewählt",
    openingHours: "Öffnungszeiten",
    eventDescription: "Eventbeschreibung",
    optionalEmail: "Optionale Email",
    tableDetails: "Tischdetails",
    eventDetails: "Eventdetails",
    adultParticipants: "Erwachsene Teilnehmer",
    includedChildren: "Kinder inbegriffen",
    participants: "Teilnehmer",
    covers: "Gedecke",
    loadingAreas: "Bereiche werden geladen…",
    noPublicAreas: "Keine öffentlichen Bereiche konfiguriert.",
    reviewEventRequest: "Eventanfrage prüfen",
    reviewReservation: "Reservierung prüfen",
    finalCheckTitle: "Letzte Kontrolle",
    finalCheckBody:
      "Prüfe die Anfrage ein letztes Mal. Wenn alles stimmt, senden wir sie an das Lokal.",
    confirmData: "Bestätigst du diese Angaben?",
    edit: "Bearbeiten",
    mapUnavailable: "Karte nicht verfügbar",
    termsLinkLabel: "Bedingungen",
    successReservationTitle: "Reservierung erhalten",
    successReservationBody:
      "Deine Anfrage wurde erfolgreich gesendet. Das Lokal prüft sie und meldet sich, falls eine Bestätigung nötig ist.",
    successEventTitle: "Eventanfrage erhalten",
    successEventBody:
      "Wir haben deine Eventanfrage erhalten. Das Lokal prüft sie und meldet sich mit Verfügbarkeit und Details zurück.",
    requestTypeLabel: "Anfragetyp",
    requestTableValue: "Tischreservierung",
    requestEventValue: "Eventanfrage",
    finalSafeHint:
      "Bitte prüfe die letzten Angaben, bevor die Anfrage an das Lokal gesendet wird.",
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
    notes: "Pedidos",
    notesPh: "Alergias, preferências, pedidos especiais…",
    eventNotesPh:
      "Conte sobre o evento, número estimado de convidados, necessidades, menu ou pedidos especiais…",
    submit: "Confirmar reserva",
    submitEvent: "Enviar pedido de evento",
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
    bookingType: "O que você quer fazer?",
    bookingReservation: "Reservar uma mesa",
    bookingEvent: "Solicitar evento",
    eventType: "Tipo de evento",
    eventTypePlaceholder: "Aniversário, formatura, empresa…",
    quoteBannerTitle: "Pedido de evento",
    quoteBannerHint:
      "Envie um pedido: o local entrará em contato com disponibilidade e proposta.",
    loadingTimes: "Carregando horários…",
    customType: "Tipo personalizado",
    poweredBy: "Powered by",
    heroEyebrow: "Reserva online",
    heroBody:
      "Reserve uma mesa ou peça informações para um evento. Poucos passos claros e resposta do local.",
    privacyTitle: "Privacidade e consentimento",
    privacyConsent:
      "Declaro que li a política de privacidade e autorizo o tratamento dos meus dados para gerenciar a reserva ou o pedido do evento.",
    privacyRequired:
      "Você precisa aceitar o consentimento de privacidade para continuar.",
    privacyLinkLabel: "Política de privacidade",
    finalStepTitle: "Último passo",
    finalStepHint:
      "Revise os dados e envie. O local entrará em contato se for necessária uma confirmação.",
    eventModeBadge: "Evento",
    serviceModeBadge: "Mesa",
    mapCardTitle: "Como chegar",
    slotRemaining: "lugares restantes",
    slotFull: "Lotado",
    yourDetails: "Seus dados",
    guestNotes: "Pedidos adicionais",
    usefulInfo: "Informações úteis",
    reservationFlow: "Seu pedido",
    reservationFlowBody:
      "Escolha mesa ou evento. Os horários ficam agrupados em uma seleção limpa, sem ocupar a página toda.",
    selected: "Selecionado",
    openingHours: "Horário",
    eventDescription: "Descrição do evento",
    optionalEmail: "Email opcional",
    tableDetails: "Detalhes da mesa",
    eventDetails: "Detalhes do evento",
    adultParticipants: "Participantes adultos",
    includedChildren: "Crianças incluídas",
    participants: "Participantes",
    covers: "Lugares",
    loadingAreas: "Carregando áreas…",
    noPublicAreas: "Nenhuma área pública configurada.",
    reviewEventRequest: "Revisar pedido de evento",
    reviewReservation: "Revisar reserva",
    finalCheckTitle: "Verificação final",
    finalCheckBody:
      "Dê uma última olhada no pedido. Se estiver tudo certo, vamos enviá-lo ao local.",
    confirmData: "Confirma estes dados?",
    edit: "Editar",
    mapUnavailable: "Mapa indisponível",
    termsLinkLabel: "Termos",
    successReservationTitle: "Reserva recebida",
    successReservationBody:
      "Seu pedido foi enviado com sucesso. O local irá revisar e entrar em contato se precisar de confirmação.",
    successEventTitle: "Pedido de evento recebido",
    successEventBody:
      "Recebemos seu pedido de evento. O local irá revisar e retornar com disponibilidade e detalhes.",
    requestTypeLabel: "Tipo de solicitação",
    requestTableValue: "Reserva de mesa",
    requestEventValue: "Pedido de evento",
    finalSafeHint:
      "Revise os últimos detalhes antes de enviar sua solicitação ao local.",
  },
};

type PublicArea = {
  id: string;
  name: string;
  public_visible?: boolean | null;
  event_visible?: boolean | null;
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

  privacy_contact_email?: string | null;
  marketing_consent_enabled?: boolean | null;
  marketing_consent_text?: string | null;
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

type CustomerActions = {
  qrImageUrl?: string | null;
  checkInUrl?: string | null;
  modifyUrl?: string | null;
  cancelUrl?: string | null;
  whatsappShareUrl?: string | null;
  telegramStartUrl?: string | null;
};

type SlotTone = "green" | "amber" | "red" | "full";

const SLOT_STATUS_COPY: Record<
  Lang,
  {
    green: string;
    amber: string;
    red: string;
    full: string;
    availableSeats: string;
    seatsLeft: string;
    fullHint: string;
    legend: string;
    selectedTime: string;
  }
> = {
  it: {
    green: "Disponibile",
    amber: "Quasi pieno",
    red: "Ultimi posti",
    full: "Fascia piena",
    availableSeats: "posti disponibili",
    seatsLeft: "posti rimasti",
    fullHint: "Lista d’attesa o cambia orario",
    legend:
      "Verde: disponibilità comoda · Arancio: fascia quasi piena · Rosso: ultimi posti",
    selectedTime: "Orario scelto",
  },
  en: {
    green: "Available",
    amber: "Almost full",
    red: "Last seats",
    full: "Full slot",
    availableSeats: "seats available",
    seatsLeft: "seats left",
    fullHint: "Waitlist or choose another time",
    legend:
      "Green: comfortable availability · Orange: almost full · Red: last seats",
    selectedTime: "Selected time",
  },
  es: {
    green: "Disponible",
    amber: "Casi completo",
    red: "Últimos lugares",
    full: "Franja completa",
    availableSeats: "plazas disponibles",
    seatsLeft: "plazas restantes",
    fullHint: "Lista de espera o cambia de horario",
    legend:
      "Verde: buena disponibilidad · Naranja: casi completo · Rojo: últimos lugares",
    selectedTime: "Horario elegido",
  },
  fr: {
    green: "Disponible",
    amber: "Presque complet",
    red: "Dernières places",
    full: "Créneau complet",
    availableSeats: "places disponibles",
    seatsLeft: "places restantes",
    fullHint: "Liste d’attente ou changez d’horaire",
    legend:
      "Vert: bonne disponibilité · Orange: presque complet · Rouge: dernières places",
    selectedTime: "Heure choisie",
  },
  de: {
    green: "Verfügbar",
    amber: "Fast voll",
    red: "Letzte Plätze",
    full: "Zeitfenster voll",
    availableSeats: "Plätze verfügbar",
    seatsLeft: "Plätze übrig",
    fullHint: "Warteliste oder andere Uhrzeit wählen",
    legend:
      "Grün: gute Verfügbarkeit · Orange: fast voll · Rot: letzte Plätze",
    selectedTime: "Gewählte Uhrzeit",
  },
  "pt-BR": {
    green: "Disponível",
    amber: "Quase lotado",
    red: "Últimos lugares",
    full: "Faixa lotada",
    availableSeats: "lugares disponíveis",
    seatsLeft: "lugares restantes",
    fullHint: "Lista de espera ou escolha outro horário",
    legend:
      "Verde: boa disponibilidade · Laranja: quase lotado · Vermelho: últimos lugares",
    selectedTime: "Horário escolhido",
  },
};

function getSlotUsedPercent(slot: AvailabilitySlot) {
  const capacity = Math.max(1, Number(slot.capacity || 0));
  const remaining = Math.max(0, Number(slot.remaining || 0));
  const used = ((capacity - remaining) / capacity) * 100;

  return Math.max(0, Math.min(100, Math.round(used)));
}

function getSlotUiState(
  slot: AvailabilitySlot,
  pax: number,
  lang: Lang,
  bookingMode: "service" | "event",
) {
  const copy = SLOT_STATUS_COPY[lang] ?? SLOT_STATUS_COPY.it;
  const remaining = Math.max(0, Number(slot.remaining || 0));
  const capacity = Math.max(1, Number(slot.capacity || 0));
  const usedPercent = getSlotUsedPercent(slot);

  const disabled =
    bookingMode === "service" && (remaining <= 0 || remaining < pax);

  if (disabled) {
    return {
      tone: "full" as SlotTone,
      disabled: true,
      usedPercent,
      label: copy.full,
      detail: copy.fullHint,
      seatsLabel: `${remaining}/${capacity}`,
    };
  }

  if (usedPercent <= 80) {
    return {
      tone: "green" as SlotTone,
      disabled: false,
      usedPercent,
      label: copy.green,
      detail: `${remaining} ${copy.availableSeats}`,
      seatsLabel: `${remaining}/${capacity}`,
    };
  }

  if (usedPercent <= 95) {
    return {
      tone: "amber" as SlotTone,
      disabled: false,
      usedPercent,
      label: copy.amber,
      detail: `${remaining} ${copy.seatsLeft}`,
      seatsLabel: `${remaining}/${capacity}`,
    };
  }

  return {
    tone: "red" as SlotTone,
    disabled: false,
    usedPercent,
    label: copy.red,
    detail: `${remaining} ${copy.seatsLeft}`,
    seatsLabel: `${remaining}/${capacity}`,
  };
}

function getSlotButtonClass(
  tone: SlotTone,
  selected: boolean,
  disabled: boolean,
) {
  const base =
    "group relative w-full overflow-hidden rounded-[1.05rem] border px-3.5 py-3 text-left transition duration-200";

  const selectedRing = selected
    ? " shadow-[0_0_0_1px_rgba(255,255,255,0.14),0_14px_34px_rgba(0,0,0,0.30)]"
    : "";

  if (disabled || tone === "full") {
    return cn(
      base,
      "border-red-300/18 bg-red-400/[0.06] text-white/76",
      "disabled:cursor-not-allowed disabled:opacity-80",
      selected ? "border-red-300/45 bg-red-400/[0.11]" : "hover:border-red-300/30",
      selectedRing,
    );
  }

  if (tone === "green") {
    return cn(
      base,
      "border-emerald-300/18 bg-emerald-400/[0.055] text-white/92",
      selected
        ? "border-emerald-300/60 bg-emerald-400/[0.14]"
        : "hover:border-emerald-300/42 hover:bg-emerald-400/[0.10]",
      selectedRing,
    );
  }

  if (tone === "amber") {
    return cn(
      base,
      "border-amber-300/20 bg-amber-400/[0.065] text-white/92",
      selected
        ? "border-amber-300/65 bg-amber-400/[0.15]"
        : "hover:border-amber-300/44 hover:bg-amber-400/[0.11]",
      selectedRing,
    );
  }

  return cn(
    base,
    "border-red-300/20 bg-red-400/[0.065] text-white/92",
    selected
      ? "border-red-300/65 bg-red-400/[0.15]"
      : "hover:border-red-300/44 hover:bg-red-400/[0.11]",
    selectedRing,
  );
}

function getSlotBadgeClass(tone: SlotTone, selected: boolean) {
  const base =
    "inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]";

  if (tone === "green") {
    return cn(
      base,
      selected
        ? "bg-emerald-200/22 text-emerald-50"
        : "bg-emerald-300/12 text-emerald-100/90",
    );
  }

  if (tone === "amber") {
    return cn(
      base,
      selected
        ? "bg-amber-200/24 text-amber-50"
        : "bg-amber-300/13 text-amber-100/90",
    );
  }

  return cn(
    base,
    selected
      ? "bg-red-200/24 text-red-50"
      : "bg-red-300/13 text-red-100/90",
  );
}

function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function WepaxWordmark({ compact = false }: { compact?: boolean }) {
  return (
    <div className={cn("flex items-center", compact ? "gap-3" : "gap-4")}>
      <div
        className={cn(
          "relative shrink-0 overflow-visible",
          compact ? "h-10 w-[124px]" : "h-12 w-[150px]",
        )}
      >
        <Image
          src="/brand/wepax-director-ai-new-logo.png"
          alt="WEPAX Director AI"
          fill
          sizes={compact ? "124px" : "150px"}
          className="object-contain object-left drop-shadow-[0_3px_14px_rgba(0,0,0,0.42)]"
          priority={compact}
        />
      </div>
    </div>
  );
}

function inputClass() {
  return "h-12 w-full rounded-[0.95rem] border border-white/10 bg-[#0a1118]/84 px-3.5 text-[14px] text-white/92 outline-none transition duration-200 placeholder:text-white/32 hover:border-emerald-300/35 hover:bg-[#0f1d1a] hover:shadow-[0_0_0_1px_rgba(110,231,183,0.10),0_0_22px_rgba(16,185,129,0.10)] focus:border-emerald-300/55 focus:bg-[#10211b] focus:shadow-[0_0_0_1px_rgba(110,231,183,0.18),0_0_26px_rgba(16,185,129,0.16)]";
}

function selectClass() {
  return "h-12 w-full rounded-[0.95rem] border border-white/10 bg-[#0a1118] px-3.5 text-[14px] text-white/92 outline-none transition duration-200 hover:border-emerald-300/35 hover:bg-[#0f1d1a] hover:shadow-[0_0_0_1px_rgba(110,231,183,0.10),0_0_22px_rgba(16,185,129,0.10)] focus:border-emerald-300/55 focus:bg-[#10211b] focus:shadow-[0_0_0_1px_rgba(110,231,183,0.18),0_0_26px_rgba(16,185,129,0.16)]";
}

function formLabelClass() {
  return "mb-2 block text-[10px] font-semibold uppercase tracking-[0.22em] text-white/48";
}

function panelClass() {
  return "rounded-[1.35rem] border border-white/10 bg-[linear-gradient(145deg,rgba(9,16,24,0.96),rgba(5,10,16,0.94))] shadow-[0_18px_55px_rgba(0,0,0,0.34)]";
}

function premiumShellClass() {
  return "bg-[radial-gradient(circle_at_18%_0%,rgba(245,158,11,0.14),transparent_32%),radial-gradient(circle_at_84%_14%,rgba(20,184,166,0.12),transparent_36%),linear-gradient(180deg,#060a0f_0%,#081018_42%,#05080d_100%)]";
}

function amberButtonClass() {
  return "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-amber-200/35 bg-[linear-gradient(180deg,rgba(245,158,11,0.82),rgba(146,82,23,0.82))] px-6 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(245,158,11,0.18),inset_0_1px_0_rgba(255,255,255,0.22)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";
}

function glassCardClass(extra?: string) {
  return cn(
    "rounded-[1.2rem] border border-white/10 bg-[#081019]/82 shadow-[0_12px_34px_rgba(0,0,0,0.28)]",
    extra,
  );
}

function isPublicArea(area: PublicArea) {
  return area.public_visible === true;
}

function isEventArea(area: PublicArea) {
  return area.event_visible === true;
}

function CounterControl({
  label,
  hint,
  value,
  onMinus,
  onPlus,
}: {
  label: string;
  hint: string;
  value: number;
  onMinus: () => void;
  onPlus: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-[1rem] border border-white/10 bg-[#0a1118]/84 px-3.5 py-3.5 transition hover:border-emerald-300/28 hover:bg-[#0f1d1a]">
      <div className="min-w-0">
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/46">
          {label}
        </div>
        <div className="mt-1 text-xs text-white/56">{hint}</div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onMinus}
          className="grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-white/82 transition hover:border-white/20 hover:bg-white/[0.08]"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>

        <div className="min-w-[2.25rem] text-center text-lg font-semibold tabular-nums text-white">
          {value}
        </div>

        <button
          type="button"
          onClick={onPlus}
          className="grid h-8 w-8 place-items-center rounded-full bg-white text-[#09101a] shadow-[0_8px_20px_rgba(255,255,255,0.10)] transition hover:brightness-105"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
function UtilityCard({
  icon,
  title,
  body,
  action,
  tone = "cyan",
}: {
  icon: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
  tone?: "cyan" | "green" | "violet" | "amber";
}) {
  const toneClass: Record<typeof tone, string> = {
    cyan:
      "border-cyan-300/24 bg-[radial-gradient(circle_at_20%_15%,rgba(34,211,238,0.22),transparent_42%),rgba(8,16,25,0.86)]",
    green:
      "border-emerald-300/24 bg-[radial-gradient(circle_at_20%_15%,rgba(34,197,94,0.24),transparent_42%),rgba(8,16,25,0.86)]",
    violet:
      "border-violet-300/24 bg-[radial-gradient(circle_at_20%_15%,rgba(168,85,247,0.24),transparent_42%),rgba(8,16,25,0.86)]",
    amber:
      "border-amber-300/28 bg-[radial-gradient(circle_at_20%_15%,rgba(245,158,11,0.26),transparent_42%),rgba(8,16,25,0.86)]",
  };

  const iconClass: Record<typeof tone, string> = {
    cyan: "bg-cyan-300/14 text-cyan-100 border-cyan-300/24",
    green: "bg-emerald-300/14 text-emerald-100 border-emerald-300/24",
    violet: "bg-violet-300/14 text-violet-100 border-violet-300/24",
    amber: "bg-amber-300/14 text-amber-100 border-amber-300/24",
  };

  return (
    <div
      className={cn(
        "rounded-[1.15rem] border p-4 shadow-[0_14px_36px_rgba(0,0,0,0.28)]",
        toneClass[tone],
      )}
    >
      <div
        className={cn(
          "grid h-11 w-11 place-items-center rounded-full border shadow-[0_0_24px_rgba(255,255,255,0.08)]",
          iconClass[tone],
        )}
      >
        {icon}
      </div>

      <div className="mt-3 text-sm font-semibold text-white/92">{title}</div>
      <div className="mt-1.5 whitespace-pre-line text-sm leading-6 text-white/66">
        {body}
      </div>

      {action ? <div className="mt-3">{action}</div> : null}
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

function formatDateItalian(value: string) {
  if (!value) return "—";
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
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

function displaySafeText(value: string | null | undefined, fallback = "—") {
  const raw = String(value || "").replace(/\s+/g, " ").trim();
  if (!raw) return fallback;
  return raw.length > 160 ? `${raw.slice(0, 157)}…` : raw;
}

function isValidEmail(value: string | null | undefined) {
  const raw = String(value || "").trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw);
}

function readCustomerActions(raw: any): CustomerActions | null {
  const source =
    raw?.customerActions ||
    raw?.customer_actions ||
    raw?.reservation?.customerActions ||
    raw?.reservation?.customer_actions ||
    raw?.post?.customerActions ||
    raw?.post?.customer_actions ||
    raw?.notifications?.customerActions ||
    raw?.notifications?.customer_actions ||
    null;

  if (!source || typeof source !== "object") return null;

  return {
    qrImageUrl: pickString(source.qrImageUrl, source.qr_image_url) || null,
    checkInUrl: pickString(source.checkInUrl, source.check_in_url) || null,
    modifyUrl: pickString(source.modifyUrl, source.modify_url) || null,
    cancelUrl: pickString(source.cancelUrl, source.cancel_url) || null,
    whatsappShareUrl:
      pickString(source.whatsappShareUrl, source.whatsapp_share_url) || null,
    telegramStartUrl:
      pickString(source.telegramStartUrl, source.telegram_start_url) || null,
  };
}

function preferredAreaLabel(lang: Lang) {
  const labels: Record<Lang, string> = {
    it: "Area preferita",
    en: "Preferred area",
    es: "Área preferida",
    fr: "Zone souhaitée",
    de: "Bevorzugter Bereich",
    "pt-BR": "Área preferida",
  };

  return labels[lang] ?? labels.it;
}

type PublicOpeningDayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

const PUBLIC_OPENING_DAY_ORDER: PublicOpeningDayKey[] = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
];

const PUBLIC_OPENING_DAY_LABELS: Record<PublicOpeningDayKey, string> = {
  mon: "Lun",
  tue: "Mar",
  wed: "Mer",
  thu: "Gio",
  fri: "Ven",
  sat: "Sab",
  sun: "Dom",
};

const PUBLIC_OPENING_DAY_INDEX: Record<PublicOpeningDayKey, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

function normalizeOpeningTime(value: unknown): string {
  const raw = String(value || "").trim();
  if (!raw) return "";

  const match = raw.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return raw;

  return `${String(match[1]).padStart(2, "0")}:${match[2]}`;
}

function openingTimeToMinutes(value: string): number | null {
  const match = value.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;

  return hours * 60 + minutes;
}

type PublicOpeningWindow = {
  start: string;
  end: string;
  startMinutes: number;
  endMinutes: number;
};

function normalizeOpeningWindow(value: unknown): PublicOpeningWindow | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const row = value as Record<string, unknown>;
  const start = normalizeOpeningTime(row.start);
  const end = normalizeOpeningTime(row.end);

  if (!start || !end) return null;

  const startMinutes = openingTimeToMinutes(start);
  const endMinutes = openingTimeToMinutes(end);

  if (startMinutes === null || endMinutes === null) return null;
  if (endMinutes <= startMinutes) return null;

  return {
    start,
    end,
    startMinutes,
    endMinutes,
  };
}

function removeContainedOpeningWindows(
  windows: PublicOpeningWindow[],
): PublicOpeningWindow[] {
  return windows.filter((current, currentIndex) => {
    const isContained = windows.some((other, otherIndex) => {
      if (currentIndex === otherIndex) return false;

      return (
        other.startMinutes <= current.startMinutes &&
        other.endMinutes >= current.endMinutes &&
        other.endMinutes - other.startMinutes >
          current.endMinutes - current.startMinutes
      );
    });

    return !isContained;
  });
}

function formatOpeningWindow(value: PublicOpeningWindow): string {
  return `${value.start}–${value.end}`;
}

function buildPublicOpeningHoursText(input: {
  note?: string | null;
  operatingHours?: unknown;
  closedWeekdays?: number[] | null;
}): string {
  const explicitNote = String(input.note || "").trim();
  if (explicitNote) return explicitNote;

  const source =
    input.operatingHours &&
    typeof input.operatingHours === "object" &&
    !Array.isArray(input.operatingHours)
      ? (input.operatingHours as Record<string, unknown>)
      : null;

  if (!source) return "—";

  const closed = Array.isArray(input.closedWeekdays)
    ? input.closedWeekdays.filter((item) => Number.isFinite(Number(item)))
    : [];

  const rows: string[] = [];

  for (const dayKey of PUBLIC_OPENING_DAY_ORDER) {
    const dayIndex = PUBLIC_OPENING_DAY_INDEX[dayKey];

    if (closed.includes(dayIndex)) continue;

    const rawWindows = Array.isArray(source[dayKey]) ? source[dayKey] : [];
    const windows = removeContainedOpeningWindows(
      rawWindows
        .map((item) => normalizeOpeningWindow(item))
        .filter((item): item is PublicOpeningWindow => Boolean(item))
        .sort((a, b) => a.startMinutes - b.startMinutes),
    ).map((item) => formatOpeningWindow(item));

    if (!windows.length) continue;

    rows.push(`${PUBLIC_OPENING_DAY_LABELS[dayKey]} ${windows.join(" / ")}`);
  }

  return rows.length ? rows.join(" · ") : "—";
}

type OpeningHoursRow = {
  day: string;
  hours: string;
};

function splitOpeningHoursRows(value: string | null | undefined): OpeningHoursRow[] {
  const raw = String(value || "")
    .replace(/\s+/g, " ")
    .replace(/\s*-\s*/g, "–")
    .replace(/\s*\/\s*/g, " / ")
    .trim();

  if (!raw || raw === "—") return [];

  const dayPattern =
    /(Lun|Mar|Mer|Gio|Ven|Sab|Dom|Mon|Tue|Wed|Thu|Fri|Sat|Sun|Mo|Di|Mi|Do|Fr|Sa|So)\s+/gi;

  const matches = Array.from(raw.matchAll(dayPattern));

  if (matches.length > 0) {
    return matches
      .map((match, index) => {
        const start = match.index ?? 0;
        const next = matches[index + 1]?.index ?? raw.length;
        const chunk = raw.slice(start, next).trim();
        const parsed = chunk.match(
          /^(Lun|Mar|Mer|Gio|Ven|Sab|Dom|Mon|Tue|Wed|Thu|Fri|Sat|Sun|Mo|Di|Mi|Do|Fr|Sa|So)\s+(.+)$/i,
        );

        if (!parsed) return null;

        return {
          day: parsed[1],
          hours: parsed[2]
            .replace(/^[·.\s]+/g, "")
            .replace(/[·.\s]+$/g, "")
            .trim(),
        };
      })
      .filter((row): row is OpeningHoursRow => Boolean(row?.day && row?.hours));
  }

  return raw
    .split(/\s*·\s*/g)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const parsed = part.match(/^([A-Za-zÀ-ÿ]{2,8})\s+(.+)$/);
      if (!parsed) return { day: "Info", hours: part };

      return {
        day: parsed[1],
        hours: parsed[2].replace(/[·.\s]+$/g, "").trim(),
      };
    });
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
  const [bookingMode, setBookingMode] = useState<"service" | "event">(
    "service",
  );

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
  const [success, setSuccess] = useState<{
    id?: string;
    customerActions?: CustomerActions | null;
  } | null>(null);
  const [showRecap, setShowRecap] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);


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
  const explicit = pickString(
    restaurant?.privacy_policy_url,
    (meta as any)?.privacy_policy_url,
    (meta as any)?.privacy_url,
  );

  if (explicit) return explicit;

  const effectiveSlug = pickString(restaurant?.slug, slug);
  return `/r/${encodeURIComponent(effectiveSlug)}/privacy`;
}, [restaurant?.privacy_policy_url, restaurant?.slug, meta, slug]);

const termsUrl = useMemo(() => {
  const effectiveSlug = pickString(restaurant?.slug, slug);
  return `/r/${encodeURIComponent(effectiveSlug)}/termini`;
}, [restaurant?.slug, slug]);

  const marketingConsentFallback = useMemo(() => {
    const copy: Record<Lang, string> = {
      it: "Acconsento a ricevere aggiornamenti e comunicazioni commerciali dal locale. Consenso facoltativo.",
      en: "I agree to receive updates and marketing communications from the venue. Optional consent.",
      es: "Acepto recibir novedades y comunicaciones comerciales del local. Consentimiento opcional.",
      fr: "J’accepte de recevoir des mises à jour et des communications commerciales du lieu. Consentement facultatif.",
      de: "Ich stimme zu, Updates und Marketing-Mitteilungen des Lokals zu erhalten. Zustimmung optional.",
      "pt-BR":
        "Concordo em receber novidades e comunicações promocionais do local. Consentimento opcional.",
    };
    return copy[lang];
  }, [lang]);

  const marketingConsentEnabled = restaurant?.marketing_consent_enabled === true;

  const marketingConsentLabel = useMemo(() => {
    const customText = (restaurant?.marketing_consent_text || "").trim();
    return customText || marketingConsentFallback;
  }, [restaurant?.marketing_consent_text, marketingConsentFallback]);

  const openingHoursText = useMemo(() => {
    return buildPublicOpeningHoursText({
      note: restaurant?.public_hours_note || null,
      operatingHours: restaurant?.operating_hours || null,
      closedWeekdays: restaurant?.closed_weekdays || null,
    });
  }, [
    restaurant?.public_hours_note,
    restaurant?.operating_hours,
    restaurant?.closed_weekdays,
  ]);

  const openingHoursRows = useMemo(() => {
    return splitOpeningHoursRows(openingHoursText);
  }, [openingHoursText]);

  const tableAreas = useMemo(() => {
    return allAreas.filter(isPublicArea);
  }, [allAreas]);

  const eventAreas = useMemo(() => {
    return allAreas.filter(isEventArea);
  }, [allAreas]);

  const selectableAreas = useMemo(() => {
    return bookingMode === "event" ? eventAreas : tableAreas;
  }, [bookingMode, eventAreas, tableAreas]);

  const areaRequired = useMemo(
    () => bookingMode === "service" && tableAreas.length > 0,
    [bookingMode, tableAreas.length],
  );

  const areaName = useMemo(
    () => allAreas.find((a) => a.id === areaId)?.name || "",
    [allAreas, areaId],
  );

    useEffect(() => {
    if (!marketingConsentEnabled && consentMarketing) {
      setConsentMarketing(false);
    }
  }, [marketingConsentEnabled, consentMarketing]);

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

        setLang((prev) => {
          const currentIsSupported = LANGS.some((x) => x.key === prev);
          if (currentIsSupported) return prev;

          const dl = (r?.default_language || "it") as Lang;
          return LANGS.some((x) => x.key === dl) ? dl : "it";
        });
      } catch (e: any) {
        console.error(e);
        if (!mounted) return;
        setError(e?.message || "Error. Please try again shortly.");
      } finally {
        if (!mounted) return;
        setLoadingRestaurant(false);
      }
    };
    run();
    return () => {
      mounted = false;
    };
  }, [slug]);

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

    if (bookingMode === "event") {
      if (areaId && !stillValid) setAreaId("");
      return;
    }

    if (!stillValid) setAreaId(selectableAreas[0].id);
  }, [selectableAreas, areaId, bookingMode]);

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
    if (bookingMode === "service" && !isValidEmail(email)) return false;
    if (bookingMode === "event" && email.trim() && !isValidEmail(email)) {
      return false;
    }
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
    email,
    consentPrivacy,
    areaRequired,
    areaId,
    bookingMode,
    availability,
    pax,
  ]);

  const openConfirmBeforeSubmit = () => {
    setError("");
    setSuccess(null);

    if (!name.trim() || !phone.trim() || !date || !time) {
      setError(t.required);
      return;
    }

    if (bookingMode === "service" && !isValidEmail(email)) {
      setError(t.emailRequiredForQr || t.required);
      return;
    }

    if (bookingMode === "event" && email.trim() && !isValidEmail(email)) {
      setError(t.emailRequiredForQr || t.required);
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

    setConfirmOpen(true);
  };

  const submit = async () => {
    setError("");
    setSuccess(null);
    setShowRecap(false);
    setConfirmOpen(false);

    if (!name.trim() || !phone.trim() || !date || !time) {
      setError(t.required);
      return;
    }
    if (bookingMode === "service" && !isValidEmail(email)) {
      setError(t.emailRequiredForQr || t.required);
      return;
    }
    if (bookingMode === "event" && email.trim() && !isValidEmail(email)) {
      setError(t.emailRequiredForQr || t.required);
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

        setSuccess({
          id: (j as any)?.inquiry?.id || (j as any)?.id,
          customerActions: null,
        });
        setShowRecap(true);
        return;
      }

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
        notes: (notes || "").trim() || null,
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

      setSuccess({
        id: (j as any)?.reservation?.id,
        customerActions: readCustomerActions(j),
      });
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
    letterSpacing: "-0.045em",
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

  const eventRequestLabel = useMemo(() => {
    const selected = (eventTypeText || "").trim();
    return selected || t.quoteBannerTitle;
  }, [eventTypeText, t.quoteBannerTitle]);

  const successTitleText =
    bookingMode === "event" ? t.successEventTitle : t.successReservationTitle;

  const successBodyText =
    bookingMode === "event" ? t.successEventBody : t.successReservationBody;

  const customerActions = success?.customerActions || null;
  const checkInQrUrl =
    pickString(customerActions?.qrImageUrl, customerActions?.checkInUrl) || "";
  const manageReservationUrl =
    pickString(customerActions?.modifyUrl, customerActions?.cancelUrl) || "";
  const whatsappShareUrl = pickString(customerActions?.whatsappShareUrl) || "";
  const telegramStartUrl = pickString(customerActions?.telegramStartUrl) || "";

  return (
    <div className={cn("relative min-h-screen overflow-x-hidden text-white", premiumShellClass())}>
      {confirmOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 px-4 backdrop-blur-xl">
          <div className="relative w-full max-w-xl overflow-hidden rounded-[1.9rem] border border-white/10 bg-[#0b1017] p-6 shadow-[0_28px_90px_rgba(0,0,0,0.55)] sm:p-7">
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/35 to-transparent" />

            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-white/78 transition hover:bg-white/[0.08] hover:text-white"
              aria-label="Chiudi"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="pr-12">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-200/20 bg-amber-300/[0.10] px-3.5 py-2 text-[11px] font-semibold text-amber-100">
                <Clock3 className="h-4 w-4" />
                {bookingMode === "event" ? "Richiesta pronta da inviare" : "Controllo finale"}
              </div>

              <h2 className="mt-5 text-[2rem] font-semibold leading-tight tracking-tight text-white sm:text-[2.2rem]">
                {bookingMode === "event"
                  ? t.reviewEventRequest
                  : t.reviewReservation}
              </h2>

              <p className="mt-3 text-[15px] leading-7 text-white/66">
                {bookingMode === "event"
                  ? "Verifica i dati principali prima di inviare la richiesta al locale."
                  : "Verifica data, orario, persone e contatti prima di confermare la prenotazione."}
              </p>
            </div>

            <div className="mt-7 space-y-3">
              <div className="flex items-start gap-3 rounded-[1.2rem] bg-white/[0.045] px-4 py-3.5">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-cyan-300/[0.12] text-cyan-100">
                  <CalendarDays className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">
                    {t.pickDate} · {t.pickTime}
                  </div>
                  <div className="mt-1 text-sm font-medium text-white/92">
                    {formatDateItalian(date)} · {displaySafeText(time)}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-[1.2rem] bg-white/[0.045] px-4 py-3.5">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-300/[0.12] text-emerald-100">
                  <Users className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">
                    {t.people}
                  </div>
                  <div className="mt-1 text-sm font-medium text-white/92">
                    {pax} {bookingMode === "event" ? t.participants : t.covers}
                  </div>
                </div>
              </div>

              <div className="rounded-[1.2rem] bg-white/[0.03] px-4 py-4">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-2 text-sm text-white/92">
                    <PhoneCall className="h-4 w-4 text-emerald-100/80" />
                    <span className="font-medium">{displaySafeText(name)}</span>
                    <span className="text-white/30">•</span>
                    <span className="text-white/72">{displaySafeText(phone)}</span>
                  </div>

                  {email.trim() ? (
                    <div className="flex items-center gap-2 text-sm text-white/70">
                      <Mail className="h-4 w-4 text-cyan-100/80" />
                      <span>{displaySafeText(email)}</span>
                    </div>
                  ) : null}

                  {notes.trim() ? (
                    <div className="rounded-[1rem] bg-black/18 px-3.5 py-3 text-sm leading-7 text-white/58">
                      {displaySafeText(notes)}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="inline-flex h-12 items-center justify-center rounded-full border border-white/14 bg-transparent px-5 text-sm font-semibold text-white/86 transition hover:bg-white/[0.05]"
              >
                {t.edit}
              </button>

              <button
                type="button"
                onClick={submit}
                disabled={submitting}
                className={amberButtonClass()}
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
        </div>
      ) : null}

      {showRecap ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 px-4 backdrop-blur-md">
          <div className="relative w-full max-w-xl overflow-hidden rounded-[1.7rem] border border-white/10 bg-[#0b1017] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.48)] sm:p-7">
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-200/35 to-transparent" />

            <button
              onClick={() => setShowRecap(false)}
              className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-white/72 transition hover:bg-white/[0.08] hover:text-white"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="pr-12">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/18 bg-emerald-400/[0.10] px-3.5 py-2 text-[11px] font-semibold text-emerald-100">
                <CheckCircle2 className="h-4 w-4" />
                {successTitleText}
              </div>

              <h2 className="mt-5 text-[2rem] font-semibold leading-tight tracking-tight text-white sm:text-[2.25rem]">
                {bookingMode === "event"
                  ? "Richiesta evento inviata"
                  : "Prenotazione confermata"}
              </h2>

              <p className="mt-3 text-[15px] leading-7 text-white/68">
                {bookingMode === "event"
                  ? successBodyText
                  : "La prenotazione è stata registrata correttamente. Puoi conservare questo riepilogo o contattare il locale per eventuali modifiche."}
              </p>
            </div>

            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <div className="rounded-[1rem] bg-white/[0.04] px-4 py-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/42">
                  {t.pickDate}
                </div>
                <div className="mt-1 text-sm font-medium text-white/92">
                  {formatDateItalian(date)}
                </div>
              </div>

              <div className="rounded-[1rem] bg-white/[0.04] px-4 py-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/42">
                  {t.pickTime}
                </div>
                <div className="mt-1 text-sm font-medium text-white/92">
                  {displaySafeText(time)}
                </div>
              </div>

              <div className="rounded-[1rem] bg-white/[0.04] px-4 py-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/42">
                  {t.people}
                </div>
                <div className="mt-1 text-sm font-medium text-white/92">
                  {pax} {bookingMode === "event" ? t.participants : t.covers}
                </div>
              </div>

              <div className="rounded-[1rem] bg-white/[0.04] px-4 py-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/42">
                  {bookingMode === "event" ? t.eventType : t.area}
                </div>
                <div className="mt-1 text-sm font-medium text-white/92">
                  {bookingMode === "event"
                    ? displaySafeText(eventRequestLabel)
                    : displaySafeText(areaName)}
                </div>
              </div>
            </div>

            {bookingMode === "service" &&
            (checkInQrUrl ||
              manageReservationUrl ||
              whatsappShareUrl ||
              telegramStartUrl) ? (
              <div className="mt-6 rounded-[1.2rem] border border-white/10 bg-white/[0.035] p-4">
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/42">
                  Riepilogo e check-in
                </div>

                <div className="mt-3 grid gap-2">
                  {checkInQrUrl ? (
                    <a
                      href={checkInQrUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-emerald-200/22 bg-emerald-400/[0.12] px-4 text-xs font-semibold text-emerald-50 transition hover:bg-emerald-400/[0.18]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t.openCheckInQr}
                    </a>
                  ) : null}

                  {manageReservationUrl ? (
                    <a
                      href={manageReservationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.055] px-4 text-xs font-semibold text-white/88 transition hover:bg-white/[0.09]"
                    >
                      <CalendarDays className="h-3.5 w-3.5" />
                      {t.manageReservation}
                    </a>
                  ) : null}

                  {whatsappShareUrl ? (
                    <a
                      href={whatsappShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-emerald-200/28 bg-emerald-500/30 px-4 text-xs font-semibold text-emerald-50 transition hover:bg-emerald-500/38"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      {t.saveOnWhatsApp}
                    </a>
                  ) : null}

                  {telegramStartUrl ? (
                    <a
                      href={telegramStartUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-cyan-200/22 bg-cyan-400/[0.12] px-4 text-xs font-semibold text-cyan-50 transition hover:bg-cyan-400/[0.18]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      {t.receiveOnTelegram}
                    </a>
                  ) : null}
                </div>

                {whatsappShareUrl || telegramStartUrl ? (
                  <div className="mt-3 space-y-1 text-[11px] leading-5 text-white/42">
                    {whatsappShareUrl ? <div>{t.manualWhatsAppHint}</div> : null}
                    {telegramStartUrl ? <div>{t.telegramHint}</div> : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            <button
              onClick={() => setShowRecap(false)}
              className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-full bg-white px-5 text-sm font-semibold text-[#09101c] transition hover:brightness-105"
            >
              {t.close}
            </button>
          </div>
        </div>
      ) : null}

      <header className="relative z-10 border-b border-white/8 bg-[#05080d]/88 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between px-4 py-3 sm:px-6">
          <WepaxWordmark compact />

          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as Lang)}
            className="h-9 rounded-full border border-white/12 bg-white/[0.045] px-3 text-xs font-semibold text-white/86 outline-none transition hover:bg-white/[0.07]"
            style={{ colorScheme: "dark" }}
          >
            {LANGS.map((l) => (
              <option key={l.key} value={l.key} className="bg-[#0b1017] text-white">
                {l.flag} {l.label}
              </option>
            ))}
          </select>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-[1180px] px-4 pb-12 pt-5 sm:px-6">
        <section className="overflow-hidden rounded-[1.65rem] border border-amber-200/20 bg-[radial-gradient(circle_at_18%_0%,rgba(245,158,11,0.18),transparent_34%),radial-gradient(circle_at_88%_12%,rgba(45,212,191,0.14),transparent_36%),linear-gradient(145deg,rgba(11,18,25,0.98),rgba(4,8,13,0.96))] shadow-[0_22px_70px_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.08)]">
          <div className="relative flex min-h-[230px] flex-col justify-center px-5 py-7 text-center sm:min-h-[260px] sm:px-8 lg:px-10">
            <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/45 to-transparent" />
            <div className="pointer-events-none absolute -bottom-24 left-1/2 h-44 w-[72%] -translate-x-1/2 rounded-full bg-amber-300/10 blur-3xl" />
            <div className="text-[12px] font-semibold uppercase tracking-[0.34em] text-amber-100/72">
              {venueType || t.heroEyebrow}
            </div>

            {restaurant?.logo_url ? (
              <div className="relative mx-auto mt-5 h-[120px] w-full max-w-[540px] overflow-hidden sm:h-[155px] lg:h-[175px]">
                <Image
                  src={restaurant.logo_url}
                  alt={`${restaurant.name} logo`}
                  fill
                  sizes="(max-width: 640px) 90vw, 560px"
                  className="object-contain object-center drop-shadow-[0_0_26px_rgba(245,158,11,0.24)]"
                  priority
                  unoptimized
                />
              </div>
            ) : (
              <h1
                className="mt-5 text-center text-[3rem] font-semibold leading-[0.92] text-amber-100 sm:text-[4.4rem]"
                style={brandNameStyle}
              >
                {effectiveName}
              </h1>
            )}

            {restaurant?.public_hours_note ? (
              <div className="mt-4 text-[14px] font-medium leading-7 text-white/72 sm:text-[16px]">
                {restaurant.public_hours_note}
              </div>
            ) : null}

            {tagline ? (
              <p className="mx-auto mt-3 max-w-[580px] text-[14px] leading-7 text-white/58 sm:text-[15px]">
                {tagline}
              </p>
            ) : null}
          </div>
        </section>

        <section className="mt-5">
          <div className={cn(panelClass(), "p-4 sm:p-6")}>
                       <div className="border-b border-white/10 pb-5">
              <div className="max-w-3xl">
                <div className="text-[10px] font-semibold uppercase tracking-[0.24em] text-amber-200/70">
                  {t.reservationFlow}
                </div>
                <h2
                  className="mt-2 text-[1.9rem] font-semibold tracking-tight text-white sm:text-[2.15rem]"
                  style={brandNameStyle}
                >
                  {bookingMode === "event" ? t.quoteBannerTitle : t.book}
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-white/62 sm:text-[15px]">
                  {bookingMode === "event"
                    ? t.quoteBannerHint
                    : "Scegli data, orario disponibile e dettagli della prenotazione. La conferma arriva solo dopo l’invio."}
                </p>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setBookingMode("service")}
                  className={cn(
                    "inline-flex h-14 w-full items-center justify-center rounded-[1rem] border px-5 text-center text-sm font-semibold transition sm:h-15 sm:text-[15px]",
                    bookingMode === "service"
                      ? "border-amber-200/36 bg-[radial-gradient(circle_at_20%_20%,rgba(245,158,11,0.22),rgba(245,158,11,0.10)_40%,rgba(255,255,255,0.02)_100%)] text-amber-50 shadow-[0_14px_34px_rgba(245,158,11,0.14)]"
                      : "border-white/12 bg-white/[0.035] text-white/82 hover:border-white/22 hover:bg-white/[0.06] hover:text-white",
                  )}
                >
                  {t.bookingReservation}
                </button>

                <button
                  type="button"
                  onClick={() => setBookingMode("event")}
                  className={cn(
                    "inline-flex h-14 w-full items-center justify-center rounded-[1rem] border px-5 text-center text-sm font-semibold transition sm:h-15 sm:text-[15px]",
                    bookingMode === "event"
                      ? "border-amber-200/36 bg-[radial-gradient(circle_at_20%_20%,rgba(245,158,11,0.22),rgba(245,158,11,0.10)_40%,rgba(255,255,255,0.02)_100%)] text-amber-50 shadow-[0_14px_34px_rgba(245,158,11,0.14)]"
                      : "border-white/12 bg-white/[0.035] text-white/82 hover:border-white/22 hover:bg-white/[0.06] hover:text-white",
                  )}
                >
                  {t.bookingEvent}
                </button>
              </div>
            </div>

            {error ? (
              <div className="mt-5 flex gap-3 rounded-[0.95rem] border border-red-300/[0.16] bg-red-400/[0.08] p-4 text-sm text-red-100">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            <div className="mt-6 space-y-6">
              <section className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.35fr)]">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                  <div>
                    <label className={formLabelClass()}>{t.pickDate}</label>
                    <div className="relative">
                      <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/34" />
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className={cn(inputClass(), "pl-10")}
                      />
                    </div>
                  </div>

                  {bookingMode === "service" ? (
                    <div>
                      <label className={formLabelClass()}>{t.servicePeriod}</label>
                      <select
                        value={servicePeriod}
                        onChange={(e) =>
                          setServicePeriod(e.target.value as "lunch" | "dinner")
                        }
                        className={selectClass()}
                      >
                        <option value="lunch">{t.lunch}</option>
                        <option value="dinner">{t.dinner}</option>
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className={formLabelClass()}>{t.eventType}</label>
                      <input
                        value={eventTypeText}
                        onChange={(e) => setEventTypeText(e.target.value)}
                        placeholder={t.eventTypePlaceholder}
                        className={inputClass()}
                        list="event-type-presets"
                      />
                      <datalist id="event-type-presets">
                        {eventTypePresets.map((p) => (
                          <option key={p} value={p} />
                        ))}
                      </datalist>
                    </div>
                  )}
                </div>

                <div>
                  <label className={formLabelClass()}>{t.pickTime}</label>

                  {loadingAvail ? (
                    <div className="flex h-12 items-center gap-2 rounded-[0.95rem] border border-white/10 bg-white/[0.035] px-3.5 text-sm text-white/52">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t.loadingTimes}
                    </div>
                  ) : availability?.closed ? (
                    <div className="flex min-h-[48px] items-center rounded-[0.95rem] border border-orange-300/[0.12] bg-orange-300/[0.08] px-3.5 py-3 text-sm text-orange-100/90">
                      {t.closed}
                    </div>
                  ) : !availability?.closed && (availability?.slots?.length || 0) === 0 ? (
                    <div className="flex min-h-[48px] items-center rounded-[0.95rem] border border-orange-300/[0.12] bg-orange-300/[0.08] px-3.5 py-3 text-sm text-orange-100/90">
                      {t.noSlots}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="max-h-[320px] overflow-y-auto rounded-[1rem] border border-white/10 bg-[#061018]/78 p-2">
                        <div className="grid gap-2 sm:grid-cols-2">
                          {(availability?.slots ?? []).map((s) => {
                            const ui = getSlotUiState(s, pax, lang, bookingMode);
                            const selected = time === s.time;

                            return (
                              <button
                                key={s.time}
                                type="button"
                                disabled={ui.disabled}
                                aria-pressed={selected}
                                onClick={() => {
                                  if (!ui.disabled) setTime(s.time);
                                }}
                                className={getSlotButtonClass(ui.tone, selected, ui.disabled)}
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <div className="text-[15px] font-semibold leading-none text-white">
                                      {s.time}
                                    </div>
                                    <div className="mt-2 text-[11px] leading-5 text-white/64">
                                      {ui.detail}
                                    </div>
                                  </div>

                                  <div className="flex shrink-0 items-center gap-2">
                                    <span className={getSlotBadgeClass(ui.tone, selected)}>
                                      {selected && bookingMode === "service" ? t.selected : ui.label}
                                    </span>

                                    {selected ? (
                                      <div className="grid h-6 w-6 place-items-center rounded-full bg-white text-[#5b3410]">
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                      </div>
                                    ) : null}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="rounded-[0.9rem] border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-[11px] leading-5 text-white/44">
                        {(SLOT_STATUS_COPY[lang] ?? SLOT_STATUS_COPY.it).legend}
                      </div>
                    </div>
                  )}
                </div>
              </section>

              <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.95fr)]">
                <CounterControl
                  label={t.adults}
                  hint={bookingMode === "event" ? t.adultParticipants : "Adulti (13+)"}
                  value={adults}
                  onMinus={() => setAdults((v) => Math.max(1, (v || 0) - 1))}
                  onPlus={() =>
                    setAdults((v) =>
                      Math.min(bookingMode === "event" ? 300 : 50, (v || 0) + 1),
                    )
                  }
                />

                <CounterControl
                  label={t.children}
                  hint="Bambini (3–12 anni)"
                  value={children}
                  onMinus={() => setChildren((v) => Math.max(0, (v || 0) - 1))}
                  onPlus={() =>
                    setChildren((v) =>
                      Math.min(bookingMode === "event" ? 300 : 50, (v || 0) + 1),
                    )
                  }
                />

                <div className="rounded-[1rem] border border-white/10 bg-[#0a1118]/84 px-3.5 py-3.5">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/46">
                    {t.total}
                  </div>
                  <div className="mt-1 text-lg font-semibold text-white">
                    {pax} {bookingMode === "event" ? t.participants : t.covers}
                  </div>
                  <div className="mt-1.5 text-xs leading-5 text-white/50">
                    {t.adults}: {adults} · {t.children}: {children}
                    {bookingMode === "service" && areaName
                      ? ` · ${t.area}: ${areaName}`
                      : ""}
                  </div>
                </div>
              </section>

              <section>
                <label className={formLabelClass()}>
                  {bookingMode === "event" ? preferredAreaLabel(lang) : t.area}
                </label>

                {loadingAreas ? (
                  <div className="flex items-center gap-2 rounded-[0.95rem] border border-white/10 bg-white/[0.035] px-4 py-4 text-sm text-white/52">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t.loadingAreas}
                  </div>
                ) : selectableAreas.length === 0 ? (
                  <div className="rounded-[0.95rem] border border-white/10 bg-white/[0.035] p-4 text-sm text-white/56">
                    {bookingMode === "event"
                      ? "Nessuna area eventi disponibile."
                      : t.noPublicAreas}
                  </div>
                ) : (
                  <select
                    value={areaId}
                    onChange={(e) => setAreaId(e.target.value)}
                    className={selectClass()}
                  >
                    <option value="">
                      {bookingMode === "event"
                        ? preferredAreaLabel(lang)
                        : t.pickArea}
                    </option>
                    {selectableAreas.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                )}
              </section>

              <section>
                <div className="mb-3 text-[10px] font-semibold uppercase tracking-[0.24em] text-white/44">
                  I tuoi dati di contatto
                </div>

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

                  <div>
                    <label className={formLabelClass()}>
                      {bookingMode === "event" ? t.optionalEmail : `${t.email} *`}
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={inputClass()}
                      placeholder="mario@mail.com"
                      autoComplete="email"
                      required={bookingMode === "service"}
                    />
                    {bookingMode === "service" ? (
                      <div className="mt-2 text-[11px] leading-5 text-white/42">
                        {t.emailForQrHint}
                      </div>
                    ) : null}
                  </div>

                  <div>
                    <label className={formLabelClass()}>
                      {bookingMode === "event" ? t.eventDescription : t.notes}
                    </label>
                    <input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className={inputClass()}
                      placeholder={
                        bookingMode === "event" ? t.eventNotesPh : t.notesPh
                      }
                    />
                  </div>
                </div>
              </section>

              <input
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="pointer-events-none absolute left-[-10000px] top-auto h-0 w-0 overflow-hidden opacity-0"
              />

              <section>
                <div className="rounded-[1rem] border border-white/10 bg-[#0a1118]/84 p-4">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={consentPrivacy}
                      onChange={(e) => setConsentPrivacy(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-amber-200/30 bg-black/20 text-amber-400 focus:ring-amber-400/40"
                    />
                    <span className="text-xs leading-6 text-white/68">
                      {t.privacyConsent}{" "}
                      <a
                        href={privacyUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-amber-200 hover:text-amber-100"
                      >
                        {t.privacyLinkLabel}
                      </a>
                    </span>
                  </label>

                  {marketingConsentEnabled ? (
                    <label className="mt-3 flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={consentMarketing}
                        onChange={(e) => setConsentMarketing(e.target.checked)}
                        className="mt-1 h-4 w-4 rounded border-white/20 bg-black/20 text-white focus:ring-white/25"
                      />
                      <span className="text-xs leading-6 text-white/56">
                        {marketingConsentLabel}
                      </span>
                    </label>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={openConfirmBeforeSubmit}
                  disabled={!canSubmit || submitting}
                  className={cn("mt-5", amberButtonClass())}
                >
                  {bookingMode === "event" ? (
                    <>
                      {t.reviewEventRequest}
                      <ChevronRight className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      {t.submit}
                      <ChevronRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </section>
            </div>
          </div>
        </section>

        <section className="mt-5 space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-[1.15rem] border border-cyan-300/24 bg-[radial-gradient(circle_at_20%_15%,rgba(34,211,238,0.20),transparent_42%),rgba(8,16,25,0.88)] p-4 shadow-[0_14px_36px_rgba(0,0,0,0.28)]">
              <div className="flex items-start gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-cyan-300/24 bg-cyan-300/14 text-cyan-100 shadow-[0_0_24px_rgba(34,211,238,0.08)]">
                  <Clock3 className="h-5 w-5" />
                </div>

                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white/94">
                    {t.openingHours}
                  </div>
                  <div className="mt-1 text-xs leading-5 text-cyan-50/54">
                    Orari indicativi del locale
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                {openingHoursRows.length > 0 ? (
                  openingHoursRows.map((row, idx) => (
                    <div
                      key={`${row.day}-${row.hours}-${idx}`}
                      className="grid grid-cols-[3.1rem_1fr] items-start gap-3 rounded-[0.95rem] border border-white/8 bg-white/[0.04] px-3 py-2.5"
                    >
                      <div className="pt-0.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-cyan-100/86">
                        {row.day}
                      </div>
                      <div className="text-[13px] font-medium leading-5 text-white/86">
                        {row.hours}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-[0.95rem] border border-white/8 bg-white/[0.04] px-3 py-3 text-[13px] text-white/62">
                    Orari non disponibili
                  </div>
                )}
              </div>
            </div>

            <UtilityCard
              tone="green"
              icon={<PhoneCall className="h-5 w-5" />}
              title={t.phone}
              body={restaurant?.phone || "—"}
              action={
                <div className="grid gap-2">
                  {telHref ? (
                    <a
                      href={telHref}
                      className="inline-flex h-9 items-center justify-center gap-2 rounded-full border border-emerald-200/18 bg-emerald-300/[0.08] px-3.5 text-xs font-semibold text-emerald-50 transition hover:bg-emerald-300/[0.12]"
                    >
                      <PhoneCall className="h-3.5 w-3.5" />
                      {t.call}
                    </a>
                  ) : null}
                  {waHref ? (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center justify-center gap-2 rounded-full border border-emerald-200/28 bg-emerald-500/30 px-3.5 text-xs font-semibold text-emerald-50 shadow-[0_0_22px_rgba(34,197,94,0.14)] transition hover:bg-emerald-500/38"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                  ) : null}
                </div>
              }
            />

            <UtilityCard
              tone="violet"
              icon={<Mail className="h-5 w-5" />}
              title={t.email}
              body={restaurant?.email || "—"}
              action={
                mailHref ? (
                  <a
                    href={mailHref}
                    className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-full border border-violet-200/18 bg-violet-300/[0.10] px-3.5 text-xs font-semibold text-violet-50 transition hover:bg-violet-300/[0.15]"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {t.sendEmail}
                  </a>
                ) : null
              }
            />

            <UtilityCard
              tone="amber"
              icon={<MapPin className="h-5 w-5" />}
              title={t.where}
              body={fullAddress || "—"}
              action={
                mapOpenUrl ? (
                  <a
                    href={mapOpenUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-full border border-amber-200/20 bg-amber-300/[0.12] px-3.5 text-xs font-semibold text-amber-50 transition hover:bg-amber-300/[0.18]"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    {t.openMaps}
                  </a>
                ) : null
              }
            />
          </div>

          <div className={cn(glassCardClass("overflow-hidden"), "border-cyan-200/14")}>
            <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div>
                <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-emerald-200/66">
                  <MapPin className="h-4 w-4" />
                  {t.mapCardTitle}
                </div>
                <div className="mt-2 text-sm text-white/68">
                  {fullAddress || "—"}
                </div>
              </div>

              {mapOpenUrl ? (
                <a
                  href={mapOpenUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.055] px-4 text-xs font-semibold text-white/86 transition hover:bg-white/[0.09]"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Apri in Google Maps
                </a>
              ) : null}
            </div>

            {mapEmbedUrl ? (
              <div className="bg-black/22">
                <iframe
                  src={mapEmbedUrl}
                  className="h-[280px] w-full opacity-90 saturate-[0.82] md:h-[340px]"
                  style={{ border: "0" }}
                  allowFullScreen={true}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            ) : (
              <div className="px-4 py-8 text-sm text-white/52 sm:px-5">
                {t.mapUnavailable}
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/8 bg-[#05080d]/88">
        <div className="mx-auto max-w-[1160px] px-4 py-5 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-[10px] uppercase tracking-[0.20em] text-white/28">
              wePAX
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px] text-white/46">
              <a
                href={privacyUrl}
                target={privacyUrl.startsWith("http") ? "_blank" : undefined}
                rel={privacyUrl.startsWith("http") ? "noreferrer noopener" : undefined}
                className="transition hover:text-white/80"
              >
                {t.privacyLinkLabel}
              </a>

              <a href={termsUrl} className="transition hover:text-white/80">
                {t.termsLinkLabel}
              </a>
            </div>

            <div className="text-[10px] uppercase tracking-[0.22em] text-white/28">
              {t.poweredBy} wePAX
            </div>
          </div>
        </div>
      </footer>

      {success?.id ? (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-3 rounded-full border border-emerald-300/15 bg-[#0d1e18]/92 px-4 py-3 text-emerald-50 shadow-[0_16px_42px_rgba(0,0,0,0.32)] backdrop-blur-xl">
          <div className="grid h-8 w-8 place-items-center rounded-full bg-emerald-300/[0.14]">
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div className="text-sm font-medium">
            {bookingMode === "event" ? successTitleText : "Prenotazione confermata"}
          </div>
        </div>
      ) : null}
    </div>
  );
}