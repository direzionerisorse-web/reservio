// lib/http/authedFetch.ts
function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(
    new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"),
  );
  return m ? decodeURIComponent(m[1]) : null;
}

export function authedFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const token = getCookie("auth-token");
  const headers = new Headers(init.headers || {});
  if (token && !headers.get("Authorization"))
    headers.set("Authorization", `Bearer ${token}`);

  return fetch(input, {
    ...init,
    headers,
    credentials: "include",
  });
}
