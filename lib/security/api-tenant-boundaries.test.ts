import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function routeSource(relativePath: string) {
  return readFileSync(new URL(`../../${relativePath}`, import.meta.url), "utf8");
}

test("areas API derives tenant access only from restaurant_members", () => {
  const source = routeSource("app/api/areas/route.ts");

  assert.match(source, /from\("restaurant_members"\)/);
  assert.match(source, /auth_user_id\.eq\.\$\{u\.user\.id\},user_id\.eq\.\$\{u\.user\.id\}/);
  assert.doesNotMatch(source, /user_metadata|app_metadata/);
  assert.doesNotMatch(source, /from\("profiles"\)/);
  assert.doesNotMatch(source, /owner_email|owner_id/);
});

test("areas writes are restricted to management roles", () => {
  const source = routeSource("app/api/areas/route.ts");

  assert.match(source, /AREA_WRITE_ROLES = new Set\(\["owner", "admin", "manager"\]\)/);
  assert.equal(
    (source.match(/rejectAreaWriteForRole\(access\.role\)/g) || []).length,
    3,
  );
});

test("public areas omit hidden rows and expose identifiers and names only", () => {
  const source = routeSource("app/api/public/areas/route.ts");

  assert.match(source, /select\("id,name"\)/);
  assert.match(source, /eq\(visibility, true\)/);
  assert.match(source, /fetchAreasSafe\(sb, restaurant\.id, "public_visible"\)/);
  assert.match(source, /fetchAreasSafe\(sb, restaurant\.id, "event_visible"\)/);
  assert.match(source, /\{ ok: true, areas: out, eventAreas: eventOut \}/);
  assert.doesNotMatch(source, /table_occupancy|max_capacity|max_tables/);
  assert.doesNotMatch(source, /const\s+q2\s*=|fallback/i);
});

test("public booking selects the list for the active request type", () => {
  const source = routeSource("app/r/[slug]/PublicRestaurantClient.tsx");

  assert.match(source, /eventAreas\?: PublicArea\[\]/);
  assert.match(
    source,
    /bookingMode === "event" \? eventAreas : tableAreas/,
  );
  assert.match(source, /setTableAreas\(tableList\)/);
  assert.match(source, /setEventAreas\(eventList\)/);
});

test("customer export requires an explicit privileged membership", () => {
  const source = routeSource("app/api/admin/customers/export/route.ts");

  assert.match(source, /auth_user_id\.eq\.\$\{userId\},user_id\.eq\.\$\{userId\}/);
  for (const role of ["owner", "admin", "manager", "marketing"]) {
    assert.match(source, new RegExp(`"${role}"`));
  }
  assert.match(source, /CUSTOMER_EXPORT_ROLES\.has\(memberRole\)/);
});

test("public menu never falls back to the private owner email", () => {
  const source = routeSource("app/api/public/menu/[token]/route.ts");

  assert.doesNotMatch(source, /owner_email/);
  assert.match(source, /email: safeNullableText\(row\.email, 160\)/);
});
