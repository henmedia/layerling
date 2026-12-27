const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export function isLocalHostname(hostname: string) {
  const normalized = hostname.trim().toLowerCase();
  if (LOCAL_HOSTS.has(normalized)) return true;
  // RFC 6761 reserves *.localhost as loopback; layerling-mcp-open.mjs already treats it as local.
  return normalized.endsWith(".localhost") && normalized.length > ".localhost".length && !normalized.startsWith(".");
}

function effectivePort(url: URL) {
  if (url.port) return url.port;
  return url.protocol === "https:" ? "443" : url.protocol === "http:" ? "80" : "";
}

function isLocalHostHeader(raw: string, protocol: string, expectedPort: string) {
  for (const part of raw.split(",")) {
    const entry = part.trim();
    if (!entry) return false;
    try {
      const hostUrl = new URL(`${protocol}//${entry}`);
      if (
        hostUrl.username ||
        hostUrl.password ||
        hostUrl.pathname !== "/" ||
        hostUrl.search ||
        hostUrl.hash ||
        !isLocalHostname(hostUrl.hostname) ||
        effectivePort(hostUrl) !== expectedPort
      ) {
        return false;
      }
    } catch {
      return false;
    }
  }
  return true;
}

export function isLocalRequest(request: Request) {
  const requestUrl = new URL(request.url);
  if (!isLocalHostname(requestUrl.hostname)) {
    return false;
  }
  const requestPort = effectivePort(requestUrl);

  // Next's dev server populates request.url from its internal fetchHostname ("localhost") rather than
  // the HTTP Host header, so a DNS-rebinding GET (no Origin, Sec-Fetch-Site: same-origin) or a LAN
  // request against -H 0.0.0.0 must still prove its Host / X-Forwarded-Host is local on the same port.
  for (const headerName of ["host", "x-forwarded-host"] as const) {
    const raw = request.headers.get(headerName);
    if (raw !== null && !isLocalHostHeader(raw, requestUrl.protocol, requestPort)) {
      return false;
    }
  }

  const origin = request.headers.get("origin");
  if (origin) {
    const trimmedOrigin = origin.trim();
    const originWithoutSlash = trimmedOrigin.endsWith("/") ? trimmedOrigin.slice(0, -1) : trimmedOrigin;
    if (!/^https?:\/\/[^/?#@\s\\]+$/i.test(originWithoutSlash) || originWithoutSlash.endsWith(":")) {
      return false;
    }
    try {
      const originUrl = new URL(originWithoutSlash);
      // Compare the port, not the whole origin: Next's dev server reports
      // request.url as "localhost" even when the browser actually connected
      // over 127.0.0.1 (or [::1]), so a page opened at that address always
      // failed this check even though it is the same loopback server.
      if (
        (originUrl.protocol !== "http:" && originUrl.protocol !== "https:") ||
        originUrl.username ||
        originUrl.password ||
        originUrl.pathname !== "/" ||
        originUrl.search ||
        originUrl.hash ||
        effectivePort(originUrl) !== requestPort ||
        !isLocalHostname(originUrl.hostname)
      ) {
        return false;
      }
    } catch {
      return false;
    }
  }

  const fetchSite = request.headers.get("sec-fetch-site");
  return !fetchSite || fetchSite === "same-origin" || fetchSite === "none";
}
