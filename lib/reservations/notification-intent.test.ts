import assert from "node:assert/strict";
import test from "node:test";

import { resolveProviderNotificationIntent } from "./notification-intent";

test("non tratta il default persistito come richiesta di invio", () => {
  assert.deepEqual(resolveProviderNotificationIntent({}), {
    requested: false,
    method: null,
  });
});

test("mappa una richiesta WhatsApp sul solo canale WhatsApp", () => {
  assert.deepEqual(
    resolveProviderNotificationIntent({ sendWhatsApp: true }),
    { requested: true, method: "whatsapp" },
  );
});

test("rispetta il canale esplicitamente richiesto", () => {
  assert.deepEqual(
    resolveProviderNotificationIntent({ notificationMethod: "telegram" }),
    { requested: true, method: "telegram" },
  );
});
