/**
 * Sending a design to the app that frames the editor (Discussion #2144), protocol version 1. A slicer's plugin
 * tab, for example, shows the editor in an iframe and takes the finished export from it instead of a download.
 * The format is documented in docs/EMBEDDING.md.
 *
 *   editor -> host   { type: "layerling:hello", version: 1 }                        on mount, only when framed
 *   host -> editor   { type: "layerling:host", version: 1, name, accepts? }         the host says who it is
 *   editor -> host   { type: "layerling:ready", version: 1, features? }
 *   editor -> host   { type: "layerling:file", version: 1, fileName, mediaType, size, data }   on the user's click only
 *
 * The host only receives: it cannot ask for the design, so nothing leaves the editor unless the user sends it from
 * the export window. Only the framing window is listened to, and only when the page is framed.
 *
 * An operator can switch on two more messages for named host origins (LAYERLING_EMBED_HOST_ORIGINS, Discussion
 * #2536), for a class tool that frames its own self-hosted copy:
 *
 *   host -> editor   { type: "layerling:open", version: 1, path }     opens a .lyl of the user's server folder
 *   editor -> host   { type: "layerling:saved", version: 1, path }    after a save to the server, no design data
 *
 * Both go only to and from a listed origin, never "*", and only after that origin has introduced itself.
 */

export const EMBED_HOST_PROTOCOL_VERSION = 1;

/** What a host may say it takes: the extensions the export window writes (a ZIP for "one file per plate"). */
export const EMBED_HOST_FORMATS = ["stl", "3mf", "obj", "step", "svg", "dxf", "png", "pdf", "zip"] as const;
export type EmbedHostFormat = (typeof EMBED_HOST_FORMATS)[number];
export const EMBED_HOST_DEFAULT_ACCEPTS: readonly EmbedHostFormat[] = ["stl", "3mf"];
export const EMBED_HOST_NAME_MAX = 40;

export type EmbedHost = { name: string; accepts: readonly EmbedHostFormat[] };

/** The messages an operator can switch on for listed origins (LAYERLING_EMBED_HOST_ORIGINS). */
export const EMBED_HOST_FEATURES = ["open", "saved"] as const;
export type EmbedHostFeature = (typeof EMBED_HOST_FEATURES)[number];
/** The setting on the server: full origins, separated by commas. Empty or missing: the two messages stay off. */
export const EMBED_HOST_ORIGINS_ENV = "LAYERLING_EMBED_HOST_ORIGINS";
/** A path longer than this is not a design anybody named by hand. */
export const EMBED_HOST_PATH_MAX = 1024;

/** The parts of a window the link uses, so a test can stand in for both sides. */
export type EmbedHostWindow = {
  parent: EmbedHostTarget;
  addEventListener: (type: "message", listener: (event: MessageEvent) => void) => void;
  removeEventListener: (type: "message", listener: (event: MessageEvent) => void) => void;
};
export type EmbedHostTarget = { postMessage: (message: unknown, targetOrigin: string, transfer?: Transferable[]) => void };

export type EmbedHostLink = {
  /** The host that introduced itself last, or null. */
  host: () => EmbedHost | null;
  /** Hands a finished export to the host. Throws when no host has introduced itself. */
  send: (fileName: string, blob: Blob) => Promise<void>;
  /**
   * Tells the host that a design was saved to the server, by its path in the user's folder. Says nothing unless
   * the host's origin is one the operator listed.
   */
  saved: (path: string) => void;
  dispose: () => void;
};

export type EmbedHostOptions = {
  /**
   * The origins the operator allows `open` and `saved` for. Asked only when the page is framed; until the answer is
   * there, messages from the host wait, so its `ready` already says what it may use.
   */
  allowedOrigins?: () => Promise<readonly string[]>;
  /** A host on an allowed origin asks to open a design: the path is checked, the server decides the rest. */
  onOpen?: (request: EmbedHostOpenRequest) => void;
};

/** Where the design to open lies: its folder in the user's server folder ("" at the top) and its file name. */
export type EmbedHostOpenRequest = { path: string; folder: string; fileName: string };

/** The name a host gives itself, as the button shows it: one line, no control characters, at most 40 characters. */
export function sanitizeHostName(value: unknown): string {
  if (typeof value !== "string") return "";
  // eslint-disable-next-line no-control-regex
  const oneLine = value.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim();
  return Array.from(oneLine).slice(0, EMBED_HOST_NAME_MAX).join("").trim();
}

/** The formats a host takes; unknown entries are dropped, and none at all means STL and 3MF. */
export function acceptedFormats(value: unknown): readonly EmbedHostFormat[] {
  if (!Array.isArray(value)) return EMBED_HOST_DEFAULT_ACCEPTS;
  const known = new Set<EmbedHostFormat>();
  for (const entry of value) {
    const format = typeof entry === "string" ? entry.trim().toLowerCase().replace(/^\./, "") : "";
    if ((EMBED_HOST_FORMATS as readonly string[]).includes(format)) known.add(format as EmbedHostFormat);
  }
  return known.size > 0 ? [...known] : EMBED_HOST_DEFAULT_ACCEPTS;
}

/** A host's introduction, or null for anything else: other types, another version, a name that is empty. */
export function parseHostMessage(data: unknown): EmbedHost | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const message = data as Record<string, unknown>;
  if (message.type !== "layerling:host" || message.version !== EMBED_HOST_PROTOCOL_VERSION) return null;
  const name = sanitizeHostName(message.name);
  if (!name) return null;
  return { name, accepts: acceptedFormats(message.accepts) };
}

/** Whether the host takes a file of this name. */
export function hostAcceptsFile(host: EmbedHost | null, fileName: string): boolean {
  if (!host) return false;
  const dot = fileName.lastIndexOf(".");
  return dot >= 0 && (host.accepts as readonly string[]).includes(fileName.slice(dot + 1).toLowerCase());
}

/** The media type a file of this name goes out as (docs/EMBEDDING.md): by its extension, whatever the blob says. */
const MEDIA_TYPES: Record<EmbedHostFormat, string> = {
  stl: "model/stl",
  "3mf": "model/3mf",
  obj: "model/obj",
  step: "model/step",
  svg: "image/svg+xml",
  dxf: "image/vnd.dxf",
  png: "image/png",
  pdf: "application/pdf",
  zip: "application/zip",
};

export async function fileMessage(fileName: string, blob: Blob) {
  const data = await blob.arrayBuffer();
  const dot = fileName.lastIndexOf(".");
  const extension = dot >= 0 ? fileName.slice(dot + 1).toLowerCase() : "";
  const mediaType = (Object.hasOwn(MEDIA_TYPES, extension) ? MEDIA_TYPES[extension as EmbedHostFormat] : "") || blob.type.split(";")[0] || "application/octet-stream";
  return {
    type: "layerling:file" as const,
    version: EMBED_HOST_PROTOCOL_VERSION,
    fileName,
    mediaType,
    size: data.byteLength,
    data,
  };
}

/**
 * One origin as an operator writes it: scheme and host, a port if needed, nothing else. A trailing slash is
 * forgiven; a path, "*", "null" or anything that is not http(s) is not an origin and gives null.
 */
export function normalizeHostOrigin(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const written = value.trim().replace(/\/$/, "");
  if (!/^https?:\/\/[^/?#@\s\\]+$/i.test(written) || written.endsWith(":")) return null;
  try {
    // As the browser writes it in event.origin: lower case, without a default port.
    return new URL(written).origin;
  } catch {
    return null;
  }
}

/** The origins of the setting: a comma separated string from the environment, or the list the server answers with. */
export function parseHostOrigins(value: unknown): string[] {
  const entries = typeof value === "string" ? value.split(",") : Array.isArray(value) ? value : [];
  const origins = new Set<string>();
  for (const entry of entries) {
    const origin = normalizeHostOrigin(entry);
    if (origin) origins.add(origin);
  }
  return [...origins];
}

/**
 * Asks the server which origins its operator allowed (`?embedHost=1` on the shared projects endpoint, which store.php
 * and the Node route both answer). Any failure, such as a copy without either, means none.
 */
export async function fetchEmbedHostOrigins(endpoint: string, fetchImpl: typeof fetch = fetch): Promise<string[]> {
  try {
    const response = await fetchImpl(`${endpoint}?embedHost=1`, { cache: "no-store" });
    if (!response.ok) return [];
    const body = (await response.json()) as { embedHostOrigins?: unknown } | null;
    return parseHostOrigins(body?.embedHostOrigins);
  } catch {
    return [];
  }
}

/**
 * The design a host asks for: a relative path of plain folder names that ends in a .lyl file. Anything that could
 * leave the user's folder or name something else (an absolute path, "..", a backslash, a control character) gives null.
 * The server checks again: this only keeps nonsense from reaching it.
 */
export function parseOpenPath(value: unknown): EmbedHostOpenRequest | null {
  if (typeof value !== "string" || value.length === 0 || value.length > EMBED_HOST_PATH_MAX) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f\\]/.test(value) || value.startsWith("/")) return null;
  const segments = value.split("/");
  if (segments.some((segment) => {
    const trimmed = segment.trim();
    return trimmed === "" || trimmed === "." || trimmed === "..";
  })) return null;
  const fileName = segments.pop()!;
  if (!/\.lyl$/i.test(fileName)) return null;
  return { path: value, folder: segments.join("/"), fileName };
}

/** An `open` request, or null for anything else. */
export function parseOpenMessage(data: unknown): EmbedHostOpenRequest | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const message = data as Record<string, unknown>;
  if (message.type !== "layerling:open" || message.version !== EMBED_HOST_PROTOCOL_VERSION) return null;
  return parseOpenPath(message.path);
}

/**
 * Listens for a host on the window that frames `self`. Not framed: nothing is listened to and nothing is said.
 * `onHost` hears every introduction (a host may introduce itself again, after a reload of its own page).
 */
export function createEmbedHostLink(
  self: EmbedHostWindow,
  onHost: (host: EmbedHost) => void,
  options: EmbedHostOptions = {},
): EmbedHostLink | null {
  const parent = self.parent;
  if (!parent || (parent as unknown) === self) return null;
  let current: { host: EmbedHost; origin: string } | null = null;
  let disposed = false;
  // A host page built from a string (a plugin tab) has the opaque origin "null", which postMessage cannot address.
  const targetOrigin = () => (!current || current.origin === "null" || !current.origin ? "*" : current.origin);
  // The operator's list: null while the server has not answered yet. No list asked for means none.
  let allowed: readonly string[] | null = options.allowedOrigins ? null : [];
  const waiting: MessageEvent[] = [];
  // "null" is never on the list: an opaque origin cannot be told apart from any other page's.
  const allowedOrigin = (origin: string) => Boolean(allowed && origin !== "null" && allowed.includes(origin));
  const featuresFor = (origin: string): readonly EmbedHostFeature[] => (allowedOrigin(origin) ? EMBED_HOST_FEATURES : []);

  const handle = (event: MessageEvent) => {
    // Messages that waited for the server's answer are not handled after dispose().
    if (disposed) return;
    const host = parseHostMessage(event.data);
    if (host) {
      current = { host, origin: event.origin };
      const features = featuresFor(event.origin);
      parent.postMessage(
        features.length > 0
          ? { type: "layerling:ready", version: EMBED_HOST_PROTOCOL_VERSION, features: [...features] }
          : { type: "layerling:ready", version: EMBED_HOST_PROTOCOL_VERSION },
        targetOrigin(),
      );
      onHost(host);
      return;
    }
    // Only from the host that introduced itself, on a listed origin: another page that frames a self-hosted copy
    // gets nothing, and neither does one on the right origin that skipped the introduction.
    const open = parseOpenMessage(event.data);
    if (!open || !current || current.origin !== event.origin || !allowedOrigin(event.origin)) return;
    options.onOpen?.(open);
  };
  const onMessage = (event: MessageEvent) => {
    if (event.source !== (parent as unknown)) return;
    if (allowed === null) {
      if (parseHostMessage(event.data) || parseOpenMessage(event.data)) waiting.push(event);
    } else handle(event);
  };
  self.addEventListener("message", onMessage);
  if (options.allowedOrigins) {
    void options.allowedOrigins()
      .then((origins) => parseHostOrigins(origins), () => [])
      .then((origins) => {
        if (disposed) return;
        allowed = origins;
        waiting.splice(0).forEach(handle);
      });
  }
  // Says nothing about the design: only that an editor is here to be introduced to.
  parent.postMessage({ type: "layerling:hello", version: EMBED_HOST_PROTOCOL_VERSION }, "*");

  return {
    host: () => current?.host ?? null,
    send: async (fileName, blob) => {
      const recipient = current;
      if (!recipient) throw new Error("No app to send to");
      const origin = targetOrigin();
      const message = await fileMessage(fileName, blob);
      if (disposed || current !== recipient) throw new Error("No app to send to");
      parent.postMessage(message, origin, [message.data]);
    },
    saved: (path) => {
      if (!current || !allowedOrigin(current.origin) || !parseOpenPath(path)) return;
      // To that origin only, never "*": the path names the user's design.
      parent.postMessage({ type: "layerling:saved", version: EMBED_HOST_PROTOCOL_VERSION, path }, current.origin);
    },
    dispose: () => {
      disposed = true;
      waiting.length = 0;
      self.removeEventListener("message", onMessage);
      current = null;
    },
  };
}
