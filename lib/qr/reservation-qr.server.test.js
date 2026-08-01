import assert from "node:assert/strict";
import test from "node:test";

import { ensureReservationQrAssets } from "./reservation-qr.server";

test("conserva gli asset esistenti quando manca una base URL pubblica", async () => {
  const previous = process.env.NEXT_PUBLIC_APP_URL;
  delete process.env.NEXT_PUBLIC_APP_URL;
  delete process.env.APP_URL;
  delete process.env.NEXT_PUBLIC_SITE_URL;
  delete process.env.SITE_URL;
  delete process.env.NEXT_PUBLIC_VERCEL_URL;
  delete process.env.VERCEL_URL;

  let storageCalls = 0;
  const result = await ensureReservationQrAssets({
    sb: {
      storage: {
        from() {
          storageCalls += 1;
          throw new Error("storage non deve essere usato");
        },
      },
    },
    reservationId: "reservation-1",
    restaurantId: "restaurant-1",
    currentQrUrl: "https://example.test/checkin?rid=reservation-1",
    currentQrImageUrl: "https://example.test/qr/reservation-1.png",
  });

  if (previous === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
  else process.env.NEXT_PUBLIC_APP_URL = previous;

  assert.equal(storageCalls, 0);
  assert.deepEqual(result, {
    qrUrl: "https://example.test/checkin?rid=reservation-1",
    qrImageUrl: "https://example.test/qr/reservation-1.png",
    qrImagePath: null,
  });
});

test("non pubblica un URL inesistente dopo un upload fallito", async () => {
  const previous = process.env.NEXT_PUBLIC_APP_URL;
  process.env.NEXT_PUBLIC_APP_URL = "http://127.0.0.1:3000";

  const filters = [];
  const updates = [];
  let publicUrlCalls = 0;
  const query = {
    eq(column, value) {
      filters.push([column, value]);
      return this;
    },
    then(resolve) {
      resolve({ error: null });
    },
  };
  const originalWarn = console.warn;
  console.warn = () => undefined;

  try {
    const result = await ensureReservationQrAssets({
      sb: {
        storage: {
          from() {
            return {
              async upload() {
                return { error: { message: "upload failed" } };
              },
              getPublicUrl() {
                publicUrlCalls += 1;
                return { data: { publicUrl: "https://invalid.test/missing.png" } };
              },
            };
          },
        },
        from(table) {
          assert.equal(table, "reservations");
          return {
            update(payload) {
              updates.push(payload);
              return query;
            },
          };
        },
      },
      reservationId: "reservation-1",
      restaurantId: "restaurant-1",
      currentQrImageUrl: "https://example.test/qr/existing.png",
    });

    assert.equal(publicUrlCalls, 0);
    assert.equal(result.qrImageUrl, "https://example.test/qr/existing.png");
    assert.equal(result.qrImagePath, null);
    assert.equal(updates[0]?.qr_image_url, result.qrImageUrl);
    assert.deepEqual(filters, [
      ["id", "reservation-1"],
      ["restaurant_id", "restaurant-1"],
    ]);
  } finally {
    console.warn = originalWarn;
    if (previous === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = previous;
  }
});
