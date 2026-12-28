/**
 * The text of the presentation (Discussion #3173): a few lines in a corner beside the model, such as the name of the
 * design, the customer and the date, on the screen and in the saved turn. It belongs to the design, so it is kept beside
 * it in the browser and in its `.lyl` file, like the drawing's title block (lib/drawingInfo.ts), never in the undo history.
 * Read straight from the storage each time, so whoever writes there (an opened file, another tab) is seen at once; the
 * text window writes with every key and draws nothing but the text again.
 */
export const PRESENTATION_TEXT_CORNERS = ["topLeft", "topRight", "bottomLeft", "bottomRight"] as const;
export type PresentationTextCorner = (typeof PRESENTATION_TEXT_CORNERS)[number];
export type PresentationText = {
  on: boolean;
  text: string;
  /** The colour of the letters, #rrggbb. */
  color: string;
  /** The colour of the box behind them, "" for none. */
  box: string;
  corner: PresentationTextCorner;
};

export const DEFAULT_PRESENTATION_TEXT: PresentationText = Object.freeze({ on: true, text: "", color: "#333333", box: "#f3f2f0", corner: "bottomLeft" });
export const PRESENTATION_TEXT_MAX_LENGTH = 600;
export const PRESENTATION_TEXT_MAX_LINES = 20;
/** Offered first, for the letters and the box alike. */
export const PRESENTATION_TEXT_PRESETS = ["#ffffff", "#f3f2f0", "#8a949c", "#333333", "#000000", "#1f4e79", "#b3261e"] as const;

export const PRESENTATION_TEXT_STORAGE_PREFIX = "layerling.presentationText.";

/** What was typed, spaces and empty lines at the end included: they are on their way to more. */
export function presentationTextOf(value: unknown): string {
  if (typeof value !== "string") return "";
  const text = value.replace(/\r\n?/g, "\n").replace(/\t/g, " ").replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, "");
  return Array.from(text.split("\n").slice(0, PRESENTATION_TEXT_MAX_LINES).join("\n")).slice(0, PRESENTATION_TEXT_MAX_LENGTH).join("");
}

/** A colour as #rrggbb in small letters (#rgb is written out), or null. */
export function presentationTextColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(text)) return text;
  return /^#[0-9a-f]{3}$/.test(text) ? `#${[...text.slice(1)].map((digit) => digit + digit).join("")}` : null;
}

/** The text read from storage or a file, or null where nothing of it differs from a new design's. */
export function normalizePresentationText(value: unknown): PresentationText | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const kept: PresentationText = {
    on: raw.on !== false,
    text: presentationTextOf(raw.text),
    color: presentationTextColor(raw.color) ?? DEFAULT_PRESENTATION_TEXT.color,
    box: raw.box === "" ? "" : presentationTextColor(raw.box) ?? DEFAULT_PRESENTATION_TEXT.box,
    corner: PRESENTATION_TEXT_CORNERS.find((corner) => corner === raw.corner) ?? DEFAULT_PRESENTATION_TEXT.corner,
  };
  return (Object.keys(kept) as (keyof PresentationText)[]).every((key) => kept[key] === DEFAULT_PRESENTATION_TEXT[key]) ? null : kept;
}

const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());
/** What the storage refused, or a design without an id has; it lasts until the page is left. */
const unstored = new Map<string, PresentationText | null>();
/** The last value read of each design, so the same text is the same object as long as nobody changes it. */
const read = new Map<string, { raw: string; value: PresentationText }>();

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== null) return presentationTextStored([event.key]);
    // All of it was cleared. A design without an id has nothing there.
    for (const id of [...unstored.keys()]) if (id) unstored.delete(id);
    tell();
  });
}

/** Others wrote or removed these keys of the storage: what stands there counts, not a text it refused before. */
export function presentationTextStored(keys: Iterable<string>) {
  let any = false;
  for (const key of keys) {
    if (!key.startsWith(PRESENTATION_TEXT_STORAGE_PREFIX)) continue;
    const id = key.slice(PRESENTATION_TEXT_STORAGE_PREFIX.length);
    if (id) unstored.delete(id);
    any = true;
  }
  if (any) tell();
}

export function readPresentationText(projectId: string | null | undefined): PresentationText {
  const id = projectId ?? "";
  return unstored.has(id) ? unstored.get(id) ?? DEFAULT_PRESENTATION_TEXT : storedPresentationText(id);
}

/** What the browser really has of it, without a text a full storage refused. */
export function storedPresentationText(id: string): PresentationText {
  if (typeof window === "undefined") return DEFAULT_PRESENTATION_TEXT;
  try {
    const raw = id ? window.localStorage.getItem(PRESENTATION_TEXT_STORAGE_PREFIX + id) : null;
    if (!raw) {
      read.delete(id);
      return DEFAULT_PRESENTATION_TEXT;
    }
    const last = read.get(id);
    if (last?.raw === raw) return last.value;
    let value = DEFAULT_PRESENTATION_TEXT;
    try {
      value = normalizePresentationText(JSON.parse(raw)) ?? DEFAULT_PRESENTATION_TEXT;
    } catch {
      // Not readable: as if there were none.
    }
    read.set(id, { raw, value });
    return value;
  } catch {
    return DEFAULT_PRESENTATION_TEXT;
  }
}

export function writePresentationText(projectId: string | null | undefined, text: PresentationText | null) {
  const id = projectId ?? "";
  const kept = normalizePresentationText(text);
  unstored.delete(id);
  try {
    if (!id) unstored.set(id, kept);
    else if (kept) window.localStorage.setItem(PRESENTATION_TEXT_STORAGE_PREFIX + id, JSON.stringify(kept));
    else window.localStorage.removeItem(PRESENTATION_TEXT_STORAGE_PREFIX + id);
  } catch {
    unstored.set(id, kept);
  }
  tell();
}

export function subscribeToPresentationText(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
