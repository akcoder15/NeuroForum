export function apiUrl(path: string): string {
  const configuredBase = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");
  if (!configuredBase || typeof window === "undefined") {
    return `${configuredBase}${path}`;
  }

  const { hostname, port } = window.location;
  const isSameOriginServer =
    hostname.endsWith(".run.app") ||
    ((hostname === "localhost" || hostname === "127.0.0.1") && port !== "5173");

  const base = isSameOriginServer ? "" : configuredBase;
  return `${base}${path}`;
}
