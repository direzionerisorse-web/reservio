export function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[2]) : null;
}

export function getTenantId(): string | null {
  if (typeof window === "undefined") return null;

  const p = new URLSearchParams(window.location.search);
  const fromQuery =
    p.get("restaurant") ||
    p.get("restaurantId") ||
    p.get("rid") ||
    p.get("tenant") ||
    null;

  const fromCookie = getCookie("active-restaurant-id");
  const fromLS = window.localStorage?.getItem("active-restaurant-id") ?? null;

  return fromQuery || fromCookie || fromLS;
}

export function setTenantId(rid: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage?.setItem("active-restaurant-id", rid);
  } catch {}
}
