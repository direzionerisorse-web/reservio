import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeIdempotencyKey,
  normalizeUuid,
  normalizeUuidList,
} from "./manage-input";

test("normalizeUuid accepts UUIDs and rejects arbitrary identifiers", () => {
  assert.equal(
    normalizeUuid(" 8B8E6A5B-6C63-4F4E-9E7C-98F88BAACAC0 "),
    "8b8e6a5b-6c63-4f4e-9e7c-98f88baacac0",
  );
  assert.equal(normalizeUuid("other-tenant"), null);
  assert.equal(normalizeUuid(null), null);
});

test("normalizeUuidList deduplicates valid areas and supports one legacy area", () => {
  const first = "8b8e6a5b-6c63-4f4e-9e7c-98f88baacac0";
  const second = "b87ea209-f940-41ea-8414-7dbf096006cb";

  assert.deepEqual(normalizeUuidList([first, "bad", first, second]), [
    first,
    second,
  ]);
  assert.deepEqual(normalizeUuidList(undefined, first), [first]);
});

test("normalizeIdempotencyKey accepts bounded opaque keys only", () => {
  assert.equal(
    normalizeIdempotencyKey("event:8b8e6a5b-6c63-4f4e-9e7c-98f88baacac0"),
    "event:8b8e6a5b-6c63-4f4e-9e7c-98f88baacac0",
  );
  assert.equal(normalizeIdempotencyKey("short"), null);
  assert.equal(normalizeIdempotencyKey("contains spaces"), null);
});
