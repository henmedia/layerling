import { useSyncExternalStore } from "react";

/*
 * The 3D mouse report (Issue #2257): on some set-ups the view runs away through 3DxWare, and what 3DxWare sends there
 * cannot be seen from anywhere else. A button in the 3D mouse settings records a few seconds of moving the cap and
 * saves a file to attach to the report: the set-up, every call 3DxWare made with what the page answered, each 3DxWare
 * step measured from the page's camera and from 3DxWare's own last one (does 3DxWare start each frame from the page's
 * camera, or from a copy of its own?), the step the page then took, and the speed the view really moved at, measured
 * on the camera itself, so a recording without 3DxWare gives the same numbers to compare. Nothing is kept while it does
 * not record, and nothing leaves the computer unless the file is attached somewhere.
 */

export const SPACE_MOUSE_REPORT_SECONDS = 10;
/** Calls 3DxWare made, kept at most: about 15 a frame for ten seconds. */
const CALL_LIMIT = 12_000;
/** Steps 3DxWare sent, kept at most: far above one a frame for ten seconds. */
const FRAME_LIMIT = 12_000;
/** The longest text and the longest list kept of a call's value: a matrix has 16 numbers, a command's id is short. */
const TEXT_LIMIT = 200;
const LIST_LIMIT = 64;

/** A turn in degrees and a move in millimetres. */
export type SpaceMouseStep = { deg: number; mm: number };

/** One step 3DxWare asked of the 3D view. */
export type SpaceMouseDriverFrame = {
  /** Milliseconds since the recording started. */
  t: number;
  /** 3DxWare read the page's camera since its last step. */
  readFirst: boolean;
  /** What 3DxWare sent, measured from the page's camera. */
  fromPage: SpaceMouseStep;
  /** What 3DxWare sent, measured from the camera it sent the frame before (null for the first of a motion). */
  fromItsLast: SpaceMouseStep | null;
  /** What the page then did to its camera, after the speed and the reversed directions. */
  applied: SpaceMouseStep;
};

/** What a sample was measured on: the 3D view's camera, in perspective or flat, or the sketch's sheet. */
export type SpaceMouseReportView = "3d" | "flat" | "sketch";

type Recording = {
  started: number;
  until: number;
  calls: Array<[number, SpaceMouseCallKind, string, unknown]>;
  callsDropped: number;
  frames: SpaceMouseDriverFrame[];
  framesDropped: number;
  /**
   * The 3D view's camera, or the sketch's sheet, once per drawn frame: time, milliseconds since the frame before, its turn
   * and its move since then, and where the flat view or the sheet zoomed, how many times larger it shows.
   */
  samples: Array<[number, number, number, number, number?]>;
  last: { t: number; view: SpaceMouseReportView; quaternion: [number, number, number, number]; position: [number, number, number]; zoom: number } | null;
  /** Reads the set-up as it is, and what it was when the recording started. */
  readSetup: SpaceMouseSetupReader | null;
  setupAtStart: Promise<SpaceMouseSetup | null>;
};

/** A read or a write of 3DxWare; a read the page could not answer is "refused", so it does not look like a null answer. */
export type SpaceMouseCallKind = "read" | "write" | "refused";

/** How the mouse is read and set, as the report's file carries it. */
export type SpaceMouseSetup = Record<string, unknown>;
export type SpaceMouseSetupReader = () => Promise<SpaceMouseSetup>;

export type SpaceMouseReportSummary = {
  seconds: number;
  /** Frames the 3D view drew per second while recording. */
  framesPerSecond: number;
  /** Seconds the camera moved at all. */
  movingSeconds: number;
  /** The camera's turn and move per second of moving, on average and at the fastest frame. */
  turnDegPerSecond: number;
  moveMmPerSecond: number;
  fastestTurnDegPerSecond: number;
  fastestMoveMmPerSecond: number;
  /** How often the flat view or the sketch's sheet doubled or halved its scale per second of moving; 0 without a zoom. */
  zoomDoublingsPerSecond: number;
  /** Steps 3DxWare sent, and how many of them it read the page's camera first. */
  driverFrames: number;
  driverFramesReadFirst: number;
};

export type SpaceMouseReportState = {
  recording: boolean;
  secondsLeft: number;
  /** The last finished recording, until the next one starts. */
  result: {
    summary: SpaceMouseReportSummary;
    data: SpaceMouseRecordingData;
    /**
     * The set-up as it was recorded, not as the settings stand when the file is saved: at the end of the recording, with
     * the one at its start beside it (a game controller is only taken up once the cap moves). Null until it is read.
     */
    setup: SpaceMouseSetup | null;
  } | null;
};

export type SpaceMouseRecordingData = {
  calls: Recording["calls"];
  callsDropped: number;
  frames: SpaceMouseDriverFrame[];
  framesDropped: number;
  samples: Recording["samples"];
};

let recording: Recording | null = null;
let stopTimer: ReturnType<typeof setTimeout> | null = null;
let tickTimer: ReturnType<typeof setInterval> | null = null;
let state: SpaceMouseReportState = { recording: false, secondsLeft: 0, result: null };
const listeners = new Set<() => void>();

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
const round = (value: number, places = 3) => Math.round(value * 10 ** places) / 10 ** places;

function setState(next: SpaceMouseReportState) {
  state = next;
  listeners.forEach((listener) => listener());
}

/** Whether a recording runs: the hooks in the views ask this first, so nothing is done while it does not. */
export function spaceMouseReportRecording() {
  return recording !== null;
}

const readSafely = (read: SpaceMouseSetupReader | null): Promise<SpaceMouseSetup | null> =>
  read ? read().catch(() => ({})) : Promise.resolve({});

export function startSpaceMouseReport(seconds = SPACE_MOUSE_REPORT_SECONDS, readSetup: SpaceMouseSetupReader | null = null) {
  if (stopTimer !== null) clearTimeout(stopTimer);
  if (tickTimer !== null) clearInterval(tickTimer);
  const started = now();
  recording = { started, until: started + seconds * 1000, calls: [], callsDropped: 0, frames: [], framesDropped: 0, samples: [], last: null, readSetup, setupAtStart: readSafely(readSetup) };
  setState({ recording: true, secondsLeft: seconds, result: null });
  tickTimer = setInterval(() => {
    if (!recording) return;
    const secondsLeft = Math.max(0, Math.ceil((recording.until - now()) / 1000));
    if (secondsLeft !== state.secondsLeft) setState({ ...state, secondsLeft });
  }, 250);
  stopTimer = setTimeout(stopSpaceMouseReport, seconds * 1000);
}

export function stopSpaceMouseReport() {
  if (stopTimer !== null) clearTimeout(stopTimer);
  if (tickTimer !== null) clearInterval(tickTimer);
  stopTimer = null;
  tickTimer = null;
  const done = recording;
  recording = null;
  if (!done) return;
  const data: SpaceMouseRecordingData = { calls: done.calls, callsDropped: done.callsDropped, frames: done.frames, framesDropped: done.framesDropped, samples: done.samples };
  const result = { summary: summarizeSpaceMouseRecording(data, (now() - done.started) / 1000), data, setup: null };
  setState({ recording: false, secondsLeft: 0, result });
  void Promise.all([readSafely(done.readSetup), done.setupAtStart]).then(([atEnd, atStart]) => {
    // A newer recording has taken its place.
    if (state.result !== result) return;
    setState({ ...state, result: { ...result, setup: { ...atEnd, atStart } } });
  });
}

/** A read or a write of 3DxWare, with the value it wrote or the page answered (navlib.ts). */
export function noteSpaceMouseDriverCall(kind: SpaceMouseCallKind, property: string, value: unknown) {
  if (!recording) return;
  if (recording.calls.length >= CALL_LIMIT) {
    recording.callsDropped += 1;
    return;
  }
  recording.calls.push([round(now() - recording.started, 1), kind, shortText(property), property === "commands.activeCommand" ? commandWithoutName(value) : shortValue(value)]);
}

/**
 * The command a button of the mouse ran, up to a colon: what follows it is a name the person typed (a kept selection's,
 * "selection-set:..."), which has no place in a file attached for all to read.
 */
function commandWithoutName(value: unknown): unknown {
  if (typeof value !== "string") return shortValue(value);
  const colon = value.indexOf(":");
  return colon < 0 ? shortText(value) : `${shortText(value.slice(0, colon))}:…`;
}

/** One step 3DxWare asked of the 3D view (navlibCamera.ts), its time filled in here. */
export function noteSpaceMouseDriverFrame(frame: Omit<SpaceMouseDriverFrame, "t">) {
  if (!recording) return;
  if (recording.frames.length >= FRAME_LIMIT) {
    recording.framesDropped += 1;
    return;
  }
  recording.frames.push({
    t: round(now() - recording.started, 1),
    readFirst: frame.readFirst,
    fromPage: roundStep(frame.fromPage),
    fromItsLast: frame.fromItsLast ? roundStep(frame.fromItsLast) : null,
    applied: roundStep(frame.applied),
  });
}

/**
 * The 3D view's camera as one frame drew it: its turn (x, y, z, w), its place in millimetres and its zoom, which only the
 * flat view changes (the other one moves the camera closer). In a sketch the sheet's middle and zoom.
 */
export function noteSpaceMouseViewCamera(
  quaternion: { x: number; y: number; z: number; w: number },
  position: { x: number; y: number; z: number },
  zoom = 1,
  view: SpaceMouseReportView = "3d",
) {
  if (!recording) return;
  const q: [number, number, number, number] = [quaternion.x, quaternion.y, quaternion.z, quaternion.w];
  const p: [number, number, number] = [position.x, position.y, position.z];
  const t = now() - recording.started;
  // From the 3D view to a sketch and back is no movement, nor is the change between perspective and flat.
  if (recording.last?.view === view) {
    const { last } = recording;
    const ratio = zoom / last.zoom;
    // A leap to almost nothing is no nought, and one that is huge does not run over: their logarithms would be endless.
    const rounded = round(ratio, 5);
    const zoomed = zoom > 0 && ratio > 0 && Number.isFinite(ratio) ? (rounded > 0 && Number.isFinite(rounded) ? rounded : Number(ratio.toPrecision(5))) : 1;
    const sample: Recording["samples"][number] = [round(t, 1), round(t - last.t, 2), round(turnBetween(last.quaternion, q), 4), round(Math.hypot(p[0] - last.position[0], p[1] - last.position[1], p[2] - last.position[2]), 4)];
    if (zoomed !== 1) sample[4] = zoomed;
    recording.samples.push(sample);
  }
  recording.last = { t, view, quaternion: q, position: p, zoom };
}

/** The angle between two turns, in degrees. */
export function turnBetween(a: readonly number[], b: readonly number[]) {
  const dot = Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]));
  return (2 * Math.acos(dot) * 180) / Math.PI;
}

export function summarizeSpaceMouseRecording(data: SpaceMouseRecordingData, seconds: number): SpaceMouseReportSummary {
  let movingSeconds = 0;
  let turn = 0;
  let move = 0;
  let fastestTurn = 0;
  let fastestMove = 0;
  let zoom = 0;
  for (const [, gapMs, deg, mm, zoomed = 1] of data.samples) {
    const gap = gapMs / 1000;
    const larger = Math.abs(Math.log2(zoomed));
    if (!(gap > 0) || (deg < 1e-4 && mm < 1e-4 && larger < 1e-4)) continue;
    zoom += larger;
    movingSeconds += gap;
    turn += deg;
    move += mm;
    fastestTurn = Math.max(fastestTurn, deg / gap);
    fastestMove = Math.max(fastestMove, mm / gap);
  }
  return {
    seconds: round(seconds, 2),
    framesPerSecond: seconds > 0 && data.samples.length ? round((data.samples.length + 1) / seconds, 1) : 0,
    movingSeconds: round(movingSeconds, 2),
    turnDegPerSecond: movingSeconds > 0 ? round(turn / movingSeconds, 2) : 0,
    moveMmPerSecond: movingSeconds > 0 ? round(move / movingSeconds, 2) : 0,
    fastestTurnDegPerSecond: round(fastestTurn, 2),
    fastestMoveMmPerSecond: round(fastestMove, 2),
    zoomDoublingsPerSecond: movingSeconds > 0 ? round(zoom / movingSeconds, 2) : 0,
    driverFrames: data.frames.length,
    driverFramesReadFirst: data.frames.filter((frame) => frame.readFirst).length,
  };
}

/** The file to attach: the set-up, the summary and everything recorded. */
export function spaceMouseReportFile(result: NonNullable<SpaceMouseReportState["result"]>) {
  return JSON.stringify({ report: "layerling-3d-mouse", version: 1, setup: result.setup, summary: result.summary, ...result.data });
}

/**
 * The file's name, after the way the mouse was read. 3DxWare may have gone while it recorded; the calls it made are in
 * the file all the same. Without a mouse seen at either end there was none to record.
 */
export function spaceMouseReportFileName({ setup, data }: NonNullable<SpaceMouseReportState["result"]>, at = new Date()) {
  const atStart = setup?.atStart as SpaceMouseSetup | null | undefined;
  const label = setup?.way === "3dx" || data.calls.length > 0
    ? "3dxware"
    : setup?.way === "none" && (atStart?.way === "none" || atStart?.way === "3dx") ? "no-mouse" : "direct";
  return `layerling-3d-mouse-${label}-${at.toISOString().replace(/[:.]/g, "-").slice(0, 19)}.json`;
}

/** What the browser and the screen are; the rest of the set-up is read by the settings that show the button. */
export function spaceMouseReportEnvironment() {
  if (typeof window === "undefined") return {};
  const agent = navigator as Navigator & { userAgentData?: { platform?: string; brands?: Array<{ brand: string; version: string }> } };
  return {
    userAgent: navigator.userAgent,
    platform: agent.userAgentData?.platform ?? navigator.platform,
    brands: agent.userAgentData?.brands?.map((brand) => `${brand.brand} ${brand.version}`),
    language: navigator.language,
    screen: { width: window.screen.width, height: window.screen.height, pixelRatio: window.devicePixelRatio },
    window: { width: window.innerWidth, height: window.innerHeight },
  };
}

/** The recording's state as it is now, outside React. */
export function spaceMouseReportState(): SpaceMouseReportState {
  return state;
}

export function useSpaceMouseReport(): SpaceMouseReportState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );
}

/** Whether a recording runs, for a view that measures itself while it does: drawn anew at its start and end only. */
export function useSpaceMouseReportRecording(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state.recording,
    () => false,
  );
}

function roundStep(step: SpaceMouseStep): SpaceMouseStep {
  return { deg: round(step.deg, 4), mm: round(step.mm, 4) };
}

const shortText = (text: string) => (text.length > TEXT_LIMIT ? `${text.slice(0, TEXT_LIMIT)}…` : text);

/** To a thousandth, so the file stays short enough to attach; small ones finer, as close up the frustum is a few thousandths. */
const shortNumber = (value: number) => round(value, Math.abs(value) < 0.1 ? 6 : 3);

/**
 * 3DxWare's values are numbers, texts, switches and plain lists of them; anything longer or nested is cut, so nothing it
 * sends can swell the file or stop its answer.
 */
function shortValue(value: unknown): unknown {
  if (value === null || typeof value !== "object") return shortEntry(value);
  if (Array.isArray(value)) {
    const entries = value.slice(0, LIST_LIMIT).map(shortEntry);
    return value.length > LIST_LIMIT ? [...entries, "…"] : entries;
  }
  return Object.fromEntries(Object.entries(value).slice(0, LIST_LIMIT).map(([key, entry]) => [shortText(key), shortEntry(entry)]));
}

function shortEntry(value: unknown): unknown {
  if (typeof value === "number") return shortNumber(value);
  if (typeof value === "string") return shortText(value);
  return value !== null && typeof value === "object" ? "…" : value;
}
