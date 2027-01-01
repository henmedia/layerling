import { useSyncExternalStore } from "react";
import { NAVLIB_INFO_URL, navlibCommandTree, NavlibSession, navlibSocketUrl, parseNavlibInfo, type NavlibActionSet, type NavlibModel } from "@/lib/navlib";
import type { NavlibMotion } from "@/lib/navlibCamera";
import { readSpaceMouseInvert, readSpaceMouseSpeed, readSpaceMouseStopAtTop, SPACE_MOUSE_INVERT_EVENT, spaceMouseSpeedFactor } from "@/lib/spaceMouse";

/*
 * The 3D mouse through 3DxWare, 3Dconnexion's driver (the third way of `SpaceMouseWay`): finds the driver's local
 * server, keeps one connection open while the page is up, and tells 3DxWare whether layerling is the window in front.
 * 3DxWare then moves the view itself, in every browser. A view that can be moved registers its navigation model; the
 * last one registered is moved (a sketch opened over the 3D view). Without 3DxWare the page asks again only when its
 * window comes to the front, at most every half minute, so nothing piles up.
 */

/** The name 3DxWare lists the page under in its own settings, where its buttons are set. */
const APP_NAME = "Layerling";
const RETRY_GAP_MS = 30_000;
const INFO_TIMEOUT_MS = 3_000;
// The info answer proves 3DxWare runs, so its handshake gets more time: a first start or a busy PC may take several seconds.
const HANDSHAKE_TIMEOUT_MS = 15_000;

export type SpaceMouseDriverState = "off" | "searching" | "connected" | "notFound";

export type SpaceMouseDriverStatus = {
  state: SpaceMouseDriverState;
  /** The 3DxWare server's version, once it answered. */
  serverVersion: string | null;
  error: string | null;
};

/** The page of 3DxWare's server; opened once, it lets the browser accept the server's certificate. */
export const SPACE_MOUSE_DRIVER_PAGE = NAVLIB_INFO_URL;

const SERVER_STATUS: SpaceMouseDriverStatus = { state: "off", serverVersion: null, error: null };

let status: SpaceMouseDriverStatus = SERVER_STATUS;
const statusListeners = new Set<() => void>();
let started = false;
let socket: WebSocket | null = null;
let session: NavlibSession | null = null;
let lastAttempt = -Infinity;
let connecting = false;
let connectGeneration = 0;
let fetchAbort: AbortController | null = null;
let handshakeTimer: ReturnType<typeof setTimeout> | null = null;
const models: NavlibModel[] = [];
const commandListeners = new Set<(id: string) => void>();
const commandSets = new Map<string, NavlibActionSet>();
let activeSet: string | null = null;
let sentCommands = "";
// The last look found no 3DxWare: a later look (on the window's focus) keeps the page reading the mouse itself meanwhile.
let missing = false;

function setStatus(patch: Partial<SpaceMouseDriverStatus>) {
  status = { ...status, ...patch };
  if (patch.state === "notFound") missing = true;
  else if (patch.state === "connected" || patch.state === "off") missing = false;
  statusListeners.forEach((listener) => listener());
}

/**
 * Whether 3DxWare drives the view now: its server answered and the session is up. The 3D mouse's other two ways then
 * leave the view alone, or the view would move twice for one push of the cap.
 */
export function spaceMouseDriverActive(): boolean {
  return status.state === "connected";
}

/** Calls the listener whenever the connection to 3DxWare changes; returns the way to stop. */
export function onSpaceMouseDriverChange(listener: () => void): () => void {
  statusListeners.add(listener);
  syncStorageListener();
  return () => {
    statusListeners.delete(listener);
    syncStorageListener();
  };
}

let motion: NavlibMotion | null = null;

/** The 3D mouse's speed and the directions reversed for this way, for the views 3DxWare moves. */
export function spaceMouseDriverMotion(): NavlibMotion {
  if (!motion) motion = { speed: spaceMouseSpeedFactor(readSpaceMouseSpeed()), invert: readSpaceMouseInvert("3dx"), stopAtTop: readSpaceMouseStopAtTop() };
  return motion;
}

function sendFocus() {
  if (!session?.ready) return;
  const focus = document.hasFocus() && !document.hidden;
  // Without the focus 3DxWare may stop in the middle of a motion and never report its end.
  if (!focus) releaseView(models[models.length - 1] ?? null);
  session.update({ focus }).catch(() => undefined);
}

/** Sends the button panel's commands when they changed since the last time this connection sent them. */
function sendCommands() {
  const current = session;
  if (!current?.ready || !commandSets.size) return;
  const sets = [...commandSets.values()];
  const signature = JSON.stringify([sets, activeSet]);
  if (signature === sentCommands) return;
  sentCommands = signature;
  current.update({ commands: { activeSet: activeSet ?? sets[0].id, tree: navlibCommandTree(sets) } }).catch(() => {
    if (session === current) sentCommands = "";
  });
}

/** Takes back what 3DxWare switched on in a view (the pivot ball, the paused turntable) when it can no longer switch it off. */
function releaseView(model: NavlibModel | null) {
  if (!model) return;
  model.write("pivot.visible", false);
  model.write("motion", false);
}

function clearHandshakeTimer() {
  if (handshakeTimer !== null) {
    clearTimeout(handshakeTimer);
    handshakeTimer = null;
  }
}

async function fetchNavlibInfo(controller: AbortController | null, timeoutMs: number): Promise<ReturnType<typeof parseNavlibInfo>> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let onAbort: (() => void) | null = null;
  const stopped = new Promise<null>((resolve) => {
    onAbort = () => resolve(null);
    controller?.signal.addEventListener("abort", onAbort, { once: true });
    timer = setTimeout(() => {
      controller?.abort();
      resolve(null);
    }, timeoutMs);
  });
  const request = (async () => {
    try {
      const response = await fetch(NAVLIB_INFO_URL, {
        cache: "no-store",
        headers: { Accept: "application/json" },
        ...(controller ? { signal: controller.signal } : {}),
      });
      return response.ok ? parseNavlibInfo(await response.text()) : null;
    } catch {
      return null;
    }
  })();
  try {
    return await Promise.race([request, stopped]);
  } finally {
    if (timer !== null) clearTimeout(timer);
    if (onAbort) controller?.signal.removeEventListener("abort", onAbort);
  }
}

function closeConnection() {
  connectGeneration += 1;
  connecting = false;
  const pendingFetch = fetchAbort;
  fetchAbort = null;
  pendingFetch?.abort();
  clearHandshakeTimer();
  releaseView(models[models.length - 1] ?? null);
  const currentSession = session;
  session = null;
  currentSession?.close();
  sentCommands = "";
  if (socket) {
    socket.onmessage = null;
    socket.onclose = null;
    socket.close();
  }
  socket = null;
}

async function connect() {
  if (!currentSpaceMouseDriverSettings().enabled || socket || typeof WebSocket === "undefined") return;
  if (connecting) {
    // Unticked and ticked again while the look before is still out: that look answers for this one too.
    if (status.state === "off") setStatus({ state: "searching", error: null });
    return;
  }
  const generation = ++connectGeneration;
  connecting = true;
  try {
    await openConnection(generation);
  } finally {
    if (connectGeneration === generation) connecting = false;
  }
}

async function openConnection(generation: number) {
  lastAttempt = performance.now();
  setStatus({ state: "searching", error: null });
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  fetchAbort = controller;
  const info = await fetchNavlibInfo(controller, INFO_TIMEOUT_MS);
  if (fetchAbort === controller) fetchAbort = null;
  if (connectGeneration !== generation) return;
  if (!info || !currentSpaceMouseDriverSettings().enabled || socket) {
    if (!socket) setStatus({ state: currentSpaceMouseDriverSettings().enabled ? "notFound" : "off" });
    return;
  }
  setStatus({ serverVersion: info.version });
  if (connectGeneration !== generation || !currentSpaceMouseDriverSettings().enabled || socket) return;
  let opened: WebSocket;
  try {
    opened = new WebSocket(navlibSocketUrl(info.port), ["wamp"]);
  } catch {
    setStatus({ state: currentSpaceMouseDriverSettings().enabled ? "notFound" : "off" });
    return;
  }
  socket = opened;
  let current: NavlibSession | null = null;
  current = new NavlibSession(APP_NAME, window.location.href, {
    send: (message) => { if (socket === opened && opened.readyState === WebSocket.OPEN) opened.send(JSON.stringify(message)); },
    model: () => models[models.length - 1] ?? null,
    ready: () => {
      if (session !== current) return;
      clearHandshakeTimer();
      setStatus({ state: "connected", error: null });
      sendFocus();
      sendCommands();
    },
    command: (id) => {
      if (session !== current) return;
      commandListeners.forEach((listener) => listener(id));
    },
    failed: (reason) => {
      if (session !== current) return;
      setStatus({ error: reason });
      closeConnection();
      setStatus({ state: currentSpaceMouseDriverSettings().enabled ? "notFound" : "off" });
    },
  });
  session = current;
  handshakeTimer = setTimeout(() => {
    if (session !== current || current.ready) return;
    closeConnection();
    setStatus({ state: currentSpaceMouseDriverSettings().enabled ? "notFound" : "off" });
  }, HANDSHAKE_TIMEOUT_MS);
  opened.onmessage = (event) => {
    if (socket !== opened || session !== current) return;
    current.handle(String(event.data));
  };
  opened.onclose = () => {
    if (socket !== opened) return;
    closeConnection();
    setStatus({ state: currentSpaceMouseDriverSettings().enabled ? "notFound" : "off" });
  };
}

function retrySoon() {
  if (!socket && currentSpaceMouseDriverSettings().enabled && performance.now() - lastAttempt >= RETRY_GAP_MS) void connect();
}

/** Looks for 3DxWare once, and again whenever the window comes to the front. Safe to call often. */
export function startSpaceMouseDriver() {
  if (started || typeof window === "undefined") return;
  started = true;
  window.addEventListener("focus", () => {
    sendFocus();
    retrySoon();
  });
  window.addEventListener("blur", sendFocus);
  document.addEventListener("visibilitychange", sendFocus);
  // The speed and the reversed directions may change in the settings while the view moves.
  window.addEventListener(SPACE_MOUSE_INVERT_EVENT, () => { motion = null; });
  void connect();
}

/** Looks again now, from the settings' button. */
export function retrySpaceMouseDriver() {
  closeConnection();
  void connect();
}

/** Makes a view the one 3DxWare moves, until the returned function takes it back. */
export function registerSpaceMouseDriverView(model: NavlibModel): () => void {
  // The view moved so far gives back its pivot ball and turntable: 3DxWare now talks to the new one.
  releaseView(models[models.length - 1] ?? null);
  models.push(model);
  syncStorageListener();
  return () => {
    const index = models.lastIndexOf(model);
    if (index >= 0) models.splice(index, 1);
    syncStorageListener();
  };
}

/** Calls the listener with the id of each command a button set to one of layerling's in 3DxWare runs. */
export function onSpaceMouseDriverCommand(listener: (id: string) => void): () => void {
  commandListeners.add(listener);
  return () => { commandListeners.delete(listener); };
}

/**
 * Offers a bank of commands to 3DxWare's button panel and makes it the active one. Banks offered before stay in
 * the panel, so the buttons set for the 3D editor are still there after a sketch.
 */
export function offerSpaceMouseDriverCommands(set: NavlibActionSet) {
  commandSets.set(set.id, set);
  activeSet = set.id;
  sendCommands();
}

/** The connection to 3DxWare as it is now, outside React. */
export function spaceMouseDriverStatus(): SpaceMouseDriverStatus {
  return status;
}

export function useSpaceMouseDriverStatus(): SpaceMouseDriverStatus {
  return useSyncExternalStore(onSpaceMouseDriverChange, () => status, () => SERVER_STATUS);
}

export type SpaceMouseDriverSettings = {
  /** Off, the page does not look for 3DxWare at all. */
  enabled: boolean;
};

export const SPACE_MOUSE_DRIVER_STORAGE_KEY = "layerling.spaceMouse3dx";

/**
 * The stored choice, else the default: on where the browser has no WebHID (Firefox, Safari), as 3DxWare is the only
 * way a 3D mouse works there; off where it has (Chrome, Edge), which read the mouse themselves and may ask the person
 * before a page reaches a server on their own computer.
 */
export function parseSpaceMouseDriverSettings(raw: unknown, browserHasWebHid: boolean): SpaceMouseDriverSettings {
  const candidate = raw && typeof raw === "object" ? raw as Partial<Record<keyof SpaceMouseDriverSettings, unknown>> : {};
  return { enabled: typeof candidate.enabled === "boolean" ? candidate.enabled : !browserHasWebHid };
}

const OFF_SETTINGS: SpaceMouseDriverSettings = { enabled: false };
let settings: SpaceMouseDriverSettings | null = null;
const settingsListeners = new Set<() => void>();
let storageListening = false;

const browserHasWebHid = () => typeof navigator !== "undefined" && "hid" in navigator;

function readStoredDriverSettings(): SpaceMouseDriverSettings {
  if (typeof window === "undefined") return OFF_SETTINGS;
  try {
    return parseSpaceMouseDriverSettings(
      JSON.parse(window.localStorage.getItem(SPACE_MOUSE_DRIVER_STORAGE_KEY) ?? "null"),
      browserHasWebHid(),
    );
  } catch {
    return parseSpaceMouseDriverSettings(null, browserHasWebHid());
  }
}

function applyDriverSettings(next: SpaceMouseDriverSettings) {
  settings = next;
  if (settings.enabled) {
    startSpaceMouseDriver();
    void connect();
  } else {
    closeConnection();
    setStatus({ state: "off", error: null });
  }
  settingsListeners.forEach((listener) => listener());
}

const onDriverSettingsStorage = (event: StorageEvent) => {
  if (event.key !== SPACE_MOUSE_DRIVER_STORAGE_KEY && event.key !== null) return;
  try {
    if (event.storageArea && event.storageArea !== window.localStorage) return;
  } catch {
    // Blocked storage access: still apply the event payload below.
  }
  let next: SpaceMouseDriverSettings;
  if (event.key === null) {
    next = readStoredDriverSettings();
  } else {
    try {
      next = parseSpaceMouseDriverSettings(JSON.parse(event.newValue ?? "null"), browserHasWebHid());
    } catch {
      next = parseSpaceMouseDriverSettings(null, browserHasWebHid());
    }
  }
  if (settings && settings.enabled === next.enabled) return;
  applyDriverSettings(next);
};

function syncStorageListener() {
  if (typeof window === "undefined") return;
  const needed = settingsListeners.size > 0 || statusListeners.size > 0 || models.length > 0;
  if (needed === storageListening) return;
  storageListening = needed;
  if (needed) window.addEventListener("storage", onDriverSettingsStorage);
  else window.removeEventListener("storage", onDriverSettingsStorage);
}

export function currentSpaceMouseDriverSettings(): SpaceMouseDriverSettings {
  if (settings) return settings;
  if (typeof window === "undefined") return OFF_SETTINGS;
  settings = readStoredDriverSettings();
  return settings;
}

export function setSpaceMouseDriverSettings(patch: Partial<SpaceMouseDriverSettings>) {
  const next = parseSpaceMouseDriverSettings({ ...currentSpaceMouseDriverSettings(), ...patch }, browserHasWebHid());
  try {
    window.localStorage.setItem(SPACE_MOUSE_DRIVER_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Blocked storage: the setting holds until the page is closed.
  }
  applyDriverSettings(next);
}

/** Calls the listener whenever "Through 3DxWare" is ticked or unticked; returns the way to stop. */
export function onSpaceMouseDriverSettingsChange(listener: () => void): () => void {
  settingsListeners.add(listener);
  syncStorageListener();
  return () => {
    settingsListeners.delete(listener);
    syncStorageListener();
  };
}

/**
 * Whether 3DxWare has the 3D mouse to itself: "Through 3DxWare" is ticked and 3DxWare is connected, or the first look for
 * it is still under way. Then the page does not read the mouse itself at all, over WebHID or as a game controller: nobody
 * steers with a game controller and a 3D mouse at once, and a second reader beside 3DxWare could move the view twice for
 * one push of the cap (Issue #2257). Ticked but not found (not installed, not running, its certificate not trusted yet),
 * the page reads the mouse itself, as unticked: Firefox and Safari have the box ticked from the start, and a mouse there
 * without 3DxWare must still work. A later look while it is missing does not take the mouse away again until 3DxWare answers.
 */
export function spaceMouseDriverClaimsMouse(): boolean {
  if (!currentSpaceMouseDriverSettings().enabled) return false;
  return status.state === "connected" || (status.state === "searching" && !missing);
}

export function useSpaceMouseDriverSettings(): SpaceMouseDriverSettings {
  return useSyncExternalStore(onSpaceMouseDriverSettingsChange, currentSpaceMouseDriverSettings, () => OFF_SETTINGS);
}
