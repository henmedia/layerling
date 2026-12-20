import { compareSemver, parseSemver } from "@/lib/appUpdate";
import { isTabPresenceMessage, TAB_PRESENCE_CHANNEL } from "@/lib/tabPresence";

/**
 * The first layerling whose tabs cope with a design storage that a newer version has raised (they open it as it
 * stands instead of failing with a VersionError). Older tabs could neither read nor save after the raise.
 */
export const FIRST_RAISE_TOLERANT_VERSION = "1.206.0";

/**
 * How long this tab listens before it counts the other tabs as known. A tab that is busy computing answered only
 * after 1.5 s in a test, so the wait is generous; it runs in the background, nobody waits for it.
 */
export const RAISE_ASK_WAIT_MS = 3000;

/** True for a version that is known and at least the first tolerant one. Anything else counts as old. */
export function toleratesRaisedStorage(version: unknown): boolean {
  if (typeof version !== "string" || !parseSemver(version)) return false;
  return compareSemver(version, FIRST_RAISE_TOLERANT_VERSION) >= 0;
}

/**
 * Decides, once per session, whether this tab may raise the design storage to the next version. It asks the other
 * layerling tabs over the presence channel and raises only when every tab that answered, early or late, is tolerant.
 *
 * Until the answer is in, saving works on the storage as it stands. Whatever goes wrong (no channel, an unknown
 * version, an error, a late answer from an old tab, a failed raise) means: no raise in this session.
 */
export type RaisePolicy = {
  /** The start page can see an old tab before the first design opens. */
  observeVersion(version: unknown): void;
  /** Starts asking in the background; harmless to call again. */
  start(): void;
  /** True once the other tabs are known to be tolerant and the raise has not started or failed. */
  raiseAllowed(): boolean;
  /**
   * Asked by the raise the moment it begins (onupgradeneeded): false when an old tab has shown up since, then the
   * raise has to abort. True stops the listening.
   */
  proceed(): boolean;
  /** The raise failed or was refused: no further attempt in this session. */
  failed(): void;
};

type ChannelLike = {
  postMessage(message: unknown): void;
  close(): void;
  onmessage: ((event: MessageEvent) => void) | null;
  onmessageerror?: ((event: MessageEvent) => void) | null;
};

export function createRaisePolicy(options: {
  createChannel?: (name: string) => ChannelLike;
  waitMs?: number;
} = {}): RaisePolicy {
  const waitMs = options.waitMs ?? RAISE_ASK_WAIT_MS;
  let state: "idle" | "asking" | "clear" | "denied" | "started" = "idle";
  let channel: ChannelLike | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const stopListening = () => {
    clearTimeout(timer);
    timer = undefined;
    const open = channel;
    channel = null;
    if (!open) return;
    open.onmessage = null;
    open.onmessageerror = null;
    try {
      open.close();
    } catch {
      // Already closed.
    }
  };
  const deny = () => {
    if (state === "started") return;
    state = "denied";
    stopListening();
  };
  const observeVersion = (version: unknown) => {
    if (!toleratesRaisedStorage(version)) deny();
  };

  const defaultCreate = (name: string): ChannelLike => {
    if (typeof BroadcastChannel === "undefined") throw new Error("No BroadcastChannel");
    return new BroadcastChannel(name) as unknown as ChannelLike;
  };

  return {
    observeVersion,
    start() {
      if (state !== "idle") return;
      state = "asking";
      let created: ChannelLike;
      try {
        created = (options.createChannel ?? defaultCreate)(TAB_PRESENCE_CHANNEL);
      } catch {
        deny();
        return;
      }
      channel = created;
      // The listener is in place before the question goes out, so no answer can slip by.
      created.onmessage = (event: MessageEvent) => {
        const message: unknown = event.data;
        if (!isTabPresenceMessage(message)) return;
        if (message.kind === "here" || message.kind === "hello") observeVersion(message.version);
      };
      created.onmessageerror = () => deny();
      try {
        created.postMessage({ kind: "ask", tabId: `raise-${Math.random().toString(36).slice(2, 10)}` });
      } catch {
        deny();
        return;
      }
      timer = setTimeout(() => {
        if (state === "asking") state = "clear";
      }, waitMs);
    },
    raiseAllowed: () => state === "clear",
    proceed() {
      if (state !== "clear") return false;
      state = "started";
      stopListening();
      return true;
    },
    failed() {
      state = "denied";
      stopListening();
    },
  };
}

let sessionPolicy: RaisePolicy | null = null;

/** The one decision all openings of the design storage in this session share. */
export function sessionRaisePolicy(): RaisePolicy {
  sessionPolicy ??= createRaisePolicy();
  return sessionPolicy;
}
