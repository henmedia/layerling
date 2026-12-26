type Environment = Record<string, string | undefined>;

/**
 * Origins that may write although they do not match the host the app sees, for a reverse proxy that
 * rewrites the host. LAYERLING_ALLOWED_ORIGINS holds full origins ("https://layerling.example.com") or
 * bare hosts ("layerling.example.com"), comma-separated. Read at request time, so the ready-made image needs no rebuild.
 */
export function allowedOrigins(env: Environment = process.env) {
  return (env.LAYERLING_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase().replace(/\/+$/, ""))
    .filter(Boolean);
}

function parseBareHttpOrigin(raw: string): URL | null {
  const value = raw.trim();
  if (!/^https?:\/\/[^/?#@\s\\]+$/i.test(value) || value.endsWith(":")) return null;
  try {
    const parsed = new URL(value);
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:")
      || parsed.username
      || parsed.password
      || parsed.pathname !== "/"
      || parsed.search
      || parsed.hash
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function parseCleanHostOrigin(protocol: string, host: string): string | null {
  if (!host || /[/?#@\s\\]/.test(host) || host.endsWith(":")) return null;
  return parseBareHttpOrigin(`${protocol}://${host}`)?.origin ?? null;
}

/**
 * Does the Origin the browser sent belong to this site? Behind Docker or a proxy request.url says localhost, so
 * X-Forwarded-Host and X-Forwarded-Proto come first. A proxy that closes HTTPS but does not say so leaves the
 * app thinking it runs on plain http; an https Origin on the very same host is then still this site.
 */
export function originMatchesRequest(request: Request, env: Environment = process.env) {
  const origin = request.headers.get("origin");
  if (!origin) {
    const fetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
    return !fetchSite || fetchSite === "same-origin" || fetchSite === "none";
  }
  try {
    const requestUrl = new URL(request.url);
    const forwardedHostHeader = request.headers.get("x-forwarded-host");
    const forwardedHost = forwardedHostHeader !== null ? (forwardedHostHeader.split(",")[0]?.trim() ?? "") : "";
    if (forwardedHostHeader !== null && !forwardedHost && forwardedHostHeader.includes(",")) return false;
    const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    const host = (forwardedHost || request.headers.get("host") || requestUrl.host).trim().toLowerCase();
    const protocol = forwardedProtocol || requestUrl.protocol.replace(/:$/, "");
    if (protocol !== "http" && protocol !== "https") return false;
    const given = parseBareHttpOrigin(origin);
    if (!given) return false;
    const expectedOrigin = parseCleanHostOrigin(protocol, host);
    if (!expectedOrigin) return false;
    if (given.origin === expectedOrigin) return true;
    if (!forwardedProtocol && given.protocol === "https:" && given.origin === parseCleanHostOrigin("https", host)) return true;
    const allowed = allowedOrigins(env);
    if (allowed.includes(given.origin.toLowerCase()) || allowed.includes(given.host.toLowerCase())) return true;
    console.warn(`layerling: refused a write from origin ${given.origin}; the app sees ${protocol}://${host}. Pass the original Host and X-Forwarded-Proto from the proxy, or list the origin in LAYERLING_ALLOWED_ORIGINS.`);
    return false;
  } catch {
    return false;
  }
}
