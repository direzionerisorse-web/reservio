// Tipi forti per evitare errori TS
export type AvailableLanguages = "it" | "en" | "fr";

export const translations = {
  it: {
    nav: {
      reservations: "Prenotazioni",
      menu: "Menu",
      loyalty: "Fedeltà",
      events: "Eventi",
      settings: "Impostazioni",
      admin: "Admin",
    },
    reservation: {
      title: "Nuova Prenotazione",
      selectDate: "Seleziona Data",
      selectTime: "Seleziona Orario",
      guests: "Numero Ospiti",
      specialRequests: "Richieste Speciali",
      book: "Prenota",
      confirm: "Conferma",
      cancel: "Annulla",
      success: "Prenotazione confermata!",
      error: "Errore nella prenotazione",
    },
    checkin: {
      title: "Check-in",
      scanQR: "Scansiona QR Code",
      welcome: "Benvenuto!",
      youAreCheckedIn: "Sei stato registrato",
      tableNumber: "Tavolo",
      guests: "Ospiti",
    },
    loyalty: {
      title: "Programma Fedeltà",
      points: "Punti",
      tier: "Livello",
      vouchers: "Voucher",
      referral: "Codice Referral",
      bronze: "Bronzo",
      silver: "Argento",
      gold: "Oro",
      platinum: "Platino",
    },
    menu: {
      title: "Menu Digitale",
      category: "Categoria",
      price: "Prezzo",
      allergens: "Allergeni",
      available: "Disponibile",
      unavailable: "Non disponibile",
    },
    events: {
      title: "Gestione Eventi",
      createEvent: "Crea Evento",
      eventName: "Nome Evento",
      eventDate: "Data Evento",
      guests: "Ospiti",
      menuSelection: "Selezione Menu",
      specialRequests: "Richieste Speciali",
    },
  },

  en: {
    nav: {
      reservations: "Reservations",
      menu: "Menu",
      loyalty: "Loyalty",
      events: "Events",
      settings: "Settings",
      admin: "Admin",
    },
    reservation: {
      title: "New Reservation",
      selectDate: "Select Date",
      selectTime: "Select Time",
      guests: "Number of Guests",
      specialRequests: "Special Requests",
      book: "Book",
      confirm: "Confirm",
      cancel: "Cancel",
      success: "Reservation confirmed!",
      error: "Error booking reservation",
    },
    checkin: {
      title: "Check-in",
      scanQR: "Scan QR Code",
      welcome: "Welcome!",
      youAreCheckedIn: "You are checked in",
      tableNumber: "Table",
      guests: "Guests",
    },
    loyalty: {
      title: "Loyalty Program",
      points: "Points",
      tier: "Tier",
      vouchers: "Vouchers",
      referral: "Referral Code",
      bronze: "Bronze",
      silver: "Silver",
      gold: "Gold",
      platinum: "Platinum",
    },
    menu: {
      title: "Digital Menu",
      category: "Category",
      price: "Price",
      allergens: "Allergens",
      available: "Available",
      unavailable: "Unavailable",
    },
    events: {
      title: "Event Management",
      createEvent: "Create Event",
      eventName: "Event Name",
      eventDate: "Event Date",
      guests: "Guests",
      menuSelection: "Menu Selection",
      specialRequests: "Special Requests",
    },
  },

  fr: {
    nav: {
      reservations: "Réservations",
      menu: "Menu",
      loyalty: "Fidélité",
      events: "Événements",
      settings: "Paramètres",
      admin: "Admin",
    },
    reservation: {
      title: "Nouvelle Réservation",
      selectDate: "Sélectionner la Date",
      selectTime: "Sélectionner l'Heure",
      guests: "Nombre de Convives",
      specialRequests: "Demandes Spéciales",
      book: "Réserver",
      confirm: "Confirmer",
      cancel: "Annuler",
      success: "Réservation confirmée!",
      error: "Erreur lors de la réservation",
    },
    checkin: {
      title: "Enregistrement",
      scanQR: "Scannez le Code QR",
      welcome: "Bienvenue!",
      youAreCheckedIn: "Vous êtes enregistré",
      tableNumber: "Table",
      guests: "Convives",
    },
    loyalty: {
      title: "Programme de Fidélité",
      points: "Points",
      tier: "Niveau",
      vouchers: "Bons",
      referral: "Code de Parrainage",
      bronze: "Bronze",
      silver: "Argent",
      gold: "Or",
      platinum: "Platine",
    },
    menu: {
      title: "Menu Numérique",
      category: "Catégorie",
      price: "Prix",
      allergens: "Allergènes",
      available: "Disponible",
      unavailable: "Indisponible",
    },
    events: {
      title: "Gestion des Événements",
      createEvent: "Créer un Événement",
      eventName: "Nom de l'Événement",
      eventDate: "Date de l'Événement",
      guests: "Convives",
      menuSelection: "Sélection du Menu",
      specialRequests: "Demandes Spéciales",
    },
  },
} as const;

// Traduttore
export function t(lang: AvailableLanguages, key: string): string {
  const keys = key.split(".");
  let value: any = translations[lang];

  for (const k of keys) {
    value = value?.[k];
  }
  return value ?? key;
}
