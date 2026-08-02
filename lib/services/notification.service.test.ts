import assert from "node:assert/strict";
import test from "node:test";

import { buildStaffTelegramCaption } from "./notification.service";

test("l'avviso Telegram staff e operativo e non contiene il QR cliente", () => {
  const caption = buildStaffTelegramCaption({
    restaurantId: "restaurant-1",
    reservationId: "reservation-1",
    method: "telegram",
    recipientId: "staff-chat",
    audience: "staff",
    customerName: "Cliente Test",
    customerEmail: "cliente@example.test",
    date: "2026-08-02",
    time: "20:30",
    pax: 4,
    area: "Sala",
    restaurantName: "Locale Test",
    qrImageUrl: "https://example.test/qr.png",
  });

  assert.match(caption, /Nuova prenotazione/);
  assert.match(caption, /Cliente Test/);
  assert.doesNotMatch(caption, /Prenotazione confermata/);
  assert.doesNotMatch(caption, /QR|check-in/i);
  assert.doesNotMatch(caption, /cliente@example\.test/);
});
