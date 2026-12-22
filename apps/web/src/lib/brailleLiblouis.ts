/*
 * Lazy WebAssembly loader and UEB Grade 2 translator backed by liblouis 3.40.0 (Discussion #2947).
 *
 * liblouis is LGPL-2.1-or-later and lives unchanged under apps/web/public/liblouis/ (built by scripts/build-liblouis.mjs).
 * Loaded on demand only when Grade 2 is actually used (switching grade, opening a Grade 2 design, or via MCP).
 * Once loaded, translation is synchronous and cached by normalized text.
 */

import {
  isUnicodeBraille6,
  isUnicodeBraille8,
  normalizeBrailleText,
  registerBrailleGrade2Translator,
  type BrailleGrade2Translation,
} from "@/lib/braille";

/** All 9 UEB table files staged in apps/web/public/liblouis/tables/. */
export const LIBLOUIS_UEB_TABLES = [
  "braille-patterns.cti",
  "en-ueb-chardefs.uti",
  "en-ueb-g1.ctb",
  "en-ueb-g2.ctb",
  "en-ueb-math.ctb",
  "latinLetterDef6Dots.uti",
  "latinUppercaseComp6.uti",
  "spaces.uti",
  "text_nabcc.dis",
] as const;

const UEB_G2_TABLE = "/tables/en-ueb-g2.ctb";
/** liblouis mode flags: dotsIO (4) | ucBrl (64) -> Unicode Braille Patterns U+2800..U+28FF. */
const LIBLOUIS_MODE_UCBRL = 4 | 64;
const GRADE2_CACHE_MAX = 128;

interface LiblouisModule {
  FS: {
    mkdir(path: string): void;
    writeFile(path: string, data: Uint8Array): void;
  };
  HEAPU16: Uint16Array;
  HEAP32: Int32Array;
  setValue(ptr: number, value: number, type: string): void;
  _malloc(size: number): number;
  _free(ptr: number): void;
  _lou_translateString(
    tableList: number,
    inbuf: number,
    inlen: number,
    outbuf: number,
    outlen: number,
    typeform: number,
    spacing: number,
    mode: number,
  ): number;
}

type LiblouisRuntime = {
  lou: LiblouisModule;
  tablePtr: number;
  charSupported: Map<string, boolean>;
};

let runtime: LiblouisRuntime | null = null;
let loadPromise: Promise<LiblouisRuntime> | null = null;
let assetBaseOverride: string | null = null;
const grade2Cache = new Map<string, BrailleGrade2Translation>();
const listeners = new Set<() => void>();

/** Overrides the base URL used to fetch liblouis/ (mirrors setManifoldAssetBase). */
export function setLiblouisAssetBase(base: string | null): void {
  assetBaseOverride = base;
}

export function isLiblouisLoaded(): boolean {
  return runtime !== null;
}

export function onLiblouisReady(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function allocCString(lou: LiblouisModule, text: string): number {
  const bytes = new TextEncoder().encode(text + "\0");
  const ptr = lou._malloc(bytes.length);
  for (let i = 0; i < bytes.length; i += 1) {
    lou.setValue(ptr + i, bytes[i], "i8");
  }
  return ptr;
}

function initRuntime(lou: LiblouisModule, tables: Array<{ name: string; bytes: Uint8Array }>): LiblouisRuntime {
  lou.FS.mkdir("/tables");
  for (const table of tables) {
    lou.FS.writeFile(`/tables/${table.name}`, table.bytes);
  }
  return {
    lou,
    tablePtr: allocCString(lou, UEB_G2_TABLE),
    charSupported: new Map(),
  };
}

async function loadInBrowser(): Promise<LiblouisRuntime> {
  const assetBase = assetBaseOverride ?? new URL(".", window.location.href).href;
  const liblouisBase = new URL("liblouis/", assetBase).href;
  const scriptUrl = new URL("liblouis.js", liblouisBase).href;
  const [mod, tables] = await Promise.all([
    import(/* webpackIgnore: true */ scriptUrl) as Promise<{
      default: (arg?: { locateFile?: (file: string) => string }) => Promise<LiblouisModule>;
    }>,
    Promise.all(
      LIBLOUIS_UEB_TABLES.map(async (name) => {
        const res = await fetch(new URL(`tables/${name}`, liblouisBase).href);
        if (!res.ok) throw new Error(`Could not load liblouis table ${name} (${res.status})`);
        return { name, bytes: new Uint8Array(await res.arrayBuffer()) };
      }),
    ),
  ]);
  const lou = await mod.default({
    locateFile: (file: string) => new URL(file, liblouisBase).href,
  });
  return initRuntime(lou, tables);
}

async function loadInNode(): Promise<LiblouisRuntime> {
  const { readFile } = await import(/* webpackIgnore: true */ "node:fs/promises");
  const { dirname, join, resolve } = await import(/* webpackIgnore: true */ "node:path");
  const { fileURLToPath, pathToFileURL } = await import(/* webpackIgnore: true */ "node:url");
  const baseDir = import.meta.url.startsWith("file:")
    ? resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "public", "liblouis")
    : resolve(process.cwd(), "apps", "web", "public", "liblouis");
  const scriptUrl = pathToFileURL(join(baseDir, "liblouis.js")).href;
  const [mod, tables] = await Promise.all([
    import(/* webpackIgnore: true */ scriptUrl) as Promise<{
      default: (arg?: { locateFile?: (file: string) => string }) => Promise<LiblouisModule>;
    }>,
    Promise.all(
      LIBLOUIS_UEB_TABLES.map(async (name) => {
        const buf = await readFile(join(baseDir, "tables", name));
        return { name, bytes: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength) };
      }),
    ),
  ]);
  const lou = await mod.default({
    locateFile: (file: string) => join(baseDir, file),
  });
  return initRuntime(lou, tables);
}

/** Loads liblouis WebAssembly and the 9 UEB tables once on demand. Retries after a transient failure. */
export function loadLiblouis(): Promise<void> {
  if (runtime) return Promise.resolve();
  if (!loadPromise) {
    const isNode = typeof process !== "undefined" && Boolean(process.versions?.node);
    const useBrowser = assetBaseOverride !== null || (typeof window !== "undefined" && typeof fetch === "function" && !isNode);
    loadPromise = (useBrowser ? loadInBrowser() : loadInNode())
      .then((rt) => {
        runtime = rt;
        listeners.forEach((listener) => listener());
        return rt;
      })
      .catch((error) => {
        loadPromise = null;
        throw error;
      });
  }
  return loadPromise.then(() => undefined);
}

function translateSegmentRaw(rt: LiblouisRuntime, input: string): string {
  if (input.length === 0) return "";
  const { lou, tablePtr } = rt;
  const inLen = input.length;
  const inPtr = lou._malloc(inLen * 2);
  const inLenPtr = lou._malloc(4);
  const outLenPtr = lou._malloc(4);
  try {
    for (let i = 0; i < inLen; i += 1) {
      lou.HEAPU16[(inPtr >> 1) + i] = input.charCodeAt(i);
    }
    let outCap = Math.max(64, inLen * 16);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      lou.HEAP32[inLenPtr >> 2] = inLen;
      lou.HEAP32[outLenPtr >> 2] = outCap;
      const outPtr = lou._malloc(outCap * 2);
      try {
        const ok = lou._lou_translateString(tablePtr, inPtr, inLenPtr, outPtr, outLenPtr, 0, 0, LIBLOUIS_MODE_UCBRL);
        const outLen = lou.HEAP32[outLenPtr >> 2];
        if (ok !== 0 || outLen < outCap) {
          let out = "";
          for (let i = 0; i < outLen; i += 1) {
            out += String.fromCharCode(lou.HEAPU16[(outPtr >> 1) + i]);
          }
          return out;
        }
      } finally {
        lou._free(outPtr);
      }
      outCap *= 2;
    }
    return "";
  } finally {
    lou._free(outLenPtr);
    lou._free(inLenPtr);
    lou._free(inPtr);
  }
}

function isOnlySixDotBraille(str: string): boolean {
  if (str.length === 0) return false;
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code < 0x2800 || code > 0x283f) return false;
  }
  return true;
}

function keepSixDotBraille(str: string): string {
  let out = "";
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code >= 0x2800 && code <= 0x283f) out += str[i];
  }
  return out;
}

/**
 * Checks whether a single BMP character has a valid 6-dot UEB mapping in liblouis.
 * Unknown characters produce liblouis's \xXXXX hex escape containing 8-dot U+2873, which is rejected here.
 */
function isCharSupportedByLiblouis(rt: LiblouisRuntime, ch: string): boolean {
  const cached = rt.charSupported.get(ch);
  if (cached !== undefined) return cached;
  if (ch === "\0" || ch.length !== 1) {
    rt.charSupported.set(ch, false);
    return false;
  }
  const translated = translateSegmentRaw(rt, ch);
  const supported = isOnlySixDotBraille(translated);
  rt.charSupported.set(ch, supported);
  return supported;
}

function translateWithRuntime(rt: LiblouisRuntime, text: string): BrailleGrade2Translation {
  const normalized = normalizeBrailleText(text);
  const cached = grade2Cache.get(normalized);
  if (cached) return cached;

  const rawLines = normalized.split("\n");
  const outLines: string[] = [];
  const skipped: string[] = [];
  const skippedSeen = new Set<string>();

  for (const rawLine of rawLines) {
    let outLine = "";
    let segment = "";
    const flushSegment = () => {
      if (segment.length > 0) {
        outLine += keepSixDotBraille(translateSegmentRaw(rt, segment));
        segment = "";
      }
    };

    for (const ch of rawLine) {
      if (isUnicodeBraille6(ch)) {
        // Direct 6-dot Unicode Braille (U+2800..U+283F) bypasses liblouis.
        flushSegment();
        outLine += ch;
      } else if (isUnicodeBraille8(ch) || ch.length > 1 || !isCharSupportedByLiblouis(rt, ch)) {
        // 8-dot braille (U+2840..U+28FF), non-BMP (emojis), and unknown chars are omitted and reported.
        if (!skippedSeen.has(ch)) {
          skippedSeen.add(ch);
          skipped.push(ch);
        }
      } else {
        segment += ch;
      }
    }
    flushSegment();
    outLines.push(outLine);
  }

  const result: BrailleGrade2Translation = {
    cells: outLines.join("\n"),
    skipped,
  };
  grade2Cache.set(normalized, result);
  while (grade2Cache.size > GRADE2_CACHE_MAX) {
    grade2Cache.delete(grade2Cache.keys().next().value!);
  }
  return result;
}

/** Translates text to UEB Grade 2 synchronously if liblouis is already loaded, or returns null. */
export function translateBrailleGrade2Sync(text: string): BrailleGrade2Translation | null {
  if (!runtime) return null;
  return translateWithRuntime(runtime, text);
}

/** Loads liblouis if needed and translates text to UEB Grade 2 (line by line, with Unicode Braille passthrough). */
export async function translateBrailleGrade2(text: string): Promise<BrailleGrade2Translation> {
  await loadLiblouis();
  return translateWithRuntime(runtime!, text);
}

registerBrailleGrade2Translator(translateBrailleGrade2Sync);
