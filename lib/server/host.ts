const APP_HOST = "app.wepax.it";
const ROOT_HOST = "wepax.it";
const WWW_HOST = "www.wepax.it";

function normalizeHost(raw: string | null | undefined) {
  const value = String(raw ?? "").trim().toLowerCase();
  if (!value) return "";

  return value.split(",")[0]!.trim().replace(/:\d+$/, "");
}

type HeaderReader = {
  get(name: string): string | null;
};

export function getRequestHost(headers: HeaderReader) {
  return normalizeHost(
    headers.get("x-forwarded-host") || headers.get("host") || "",
  );
}

export function isAppHost(host: string) {
  return host === APP_HOST || host === "localhost" || host === "127.0.0.1";
}

export function isMarketingHost(host: string) {
  if (!host) return false;
  return host === ROOT_HOST || host === WWW_HOST;
}

export function getCanonicalAppUrl(pathname: string) {
  return `https://${APP_HOST}${pathname.startsWith("/") ? pathname : `/${pathname}`}`;
}
