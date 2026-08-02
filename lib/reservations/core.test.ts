import assert from "node:assert/strict";
import test from "node:test";

import {
  dateInTimeZone,
  normalizeReservationDate,
  normalizeReservationStatus,
  isDailyAnalyticsReservation,
  operationalTotals,
  reservationPax,
} from "./core";

test("normalizza gli stati operativi italiani e legacy", () => {
  assert.equal(normalizeReservationStatus("Confermato"), "confirmed");
  assert.equal(normalizeReservationStatus("In Attesa"), "pending");
  assert.equal(normalizeReservationStatus("ARRIVATO"), "arriving");
  assert.equal(normalizeReservationStatus("checked_in"), "arriving");
  assert.equal(normalizeReservationStatus("in_progress"), "arriving");
  assert.equal(normalizeReservationStatus("No-Show"), "no_show");
  assert.equal(normalizeReservationStatus("Cancellato"), "cancelled");
});

test("calcola i pax da campi correnti e legacy", () => {
  assert.equal(reservationPax({ pax: "4" }), 4);
  assert.equal(reservationPax({ pax_calcolati: "5" }), 5);
  assert.equal(reservationPax({ guests_adults: 2, guests_children: 1 }), 3);
  assert.equal(reservationPax({ adults: 2, children: 2 }), 4);
});

test("esclude cancellate, no-show e completate dai coperti operativi", () => {
  const totals = operationalTotals([
    { status: "Confermato", pax: 3 },
    { status: "In Attesa", pax_calcolati: 2 },
    { status: "Arrivato", guests_adults: 2, guests_children: 1 },
    { status: "Completato", pax: 8 },
    { status: "No-Show", pax: 5 },
    { status: "Cancellato", pax: 4 },
  ]);
  assert.deepEqual(totals, {
    reservations: 3,
    pax: 8,
    pending: 1,
    confirmed: 1,
    arriving: 1,
  });
});

test("mantiene operativi gli stati di check-in legacy", () => {
  const totals = operationalTotals([
    { status: "checked_in", pax: 2 },
    { status: "in_progress", pax: 3 },
  ]);
  assert.deepEqual(totals, {
    reservations: 2,
    pax: 5,
    pending: 0,
    confirmed: 0,
    arriving: 2,
  });
});

test("conta nello storico solo prenotazioni effettive o completate", () => {
  assert.equal(isDailyAnalyticsReservation("confirmed"), true);
  assert.equal(isDailyAnalyticsReservation("checked_in"), true);
  assert.equal(isDailyAnalyticsReservation("completed"), true);
  assert.equal(isDailyAnalyticsReservation("waiting_list"), false);
  assert.equal(isDailyAnalyticsReservation("cancelled"), false);
  assert.equal(isDailyAnalyticsReservation("unknown_status"), false);
});

test("normalizza date ISO e italiane senza rollover impliciti", () => {
  assert.equal(normalizeReservationDate("2026-07-22"), "2026-07-22");
  assert.equal(normalizeReservationDate("22/07/2026"), "2026-07-22");
  assert.equal(normalizeReservationDate("31/02/2026"), null);
});

test("usa Europe/Rome al confine UTC della giornata", () => {
  const instant = new Date("2026-07-21T22:30:00.000Z");
  assert.equal(dateInTimeZone(instant, "Europe/Rome"), "2026-07-22");
});
