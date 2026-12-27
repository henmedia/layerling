import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { customFontErrorMessage } from "@/lib/customFontFile";
import { setLanguage, t } from "@/lib/i18n";
import { isKernelMemoryFault, isWasmMemoryFaultMessage } from "@/lib/kernelFault";
import { isProgramLoadError, isProgramLoadErrorMessage } from "@/lib/programLoadError";
import { localizedError, localizedThrownError } from "@/lib/userErrors";

const ROOT = path.resolve(".");

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let s = Math.imul(a ^ (a >>> 15), 1 | a);
    s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) ^ s;
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  };
}

describe("audit gp38-19: programLoadError accuracy and callers", () => {
  afterEach(async () => {
    await setLanguage("en");
  });

  it("keeps Emscripten WASM runtime traps classified as kernel memory faults, not program load errors", () => {
    const traps = [
      "Aborted(wasm trap: unreachable). Build with -sASSERTIONS for more info.",
      "Aborted(wasm function signature mismatch). Build with -sASSERTIONS for more info.",
      "Aborted(wasm memory access out of bounds). Build with -sASSERTIONS for more info.",
      "Aborted(wasm table index is out of bounds)",
    ];
    for (const msg of traps) {
      const err = new WebAssembly.RuntimeError(msg);
      expect(isProgramLoadErrorMessage(msg), msg).toBe(false);
      expect(isProgramLoadError(err), msg).toBe(false);
      expect(isWasmMemoryFaultMessage(msg, "RuntimeError"), msg).toBe(true);
      expect(isKernelMemoryFault(err), msg).toBe(true);
      expect(localizedThrownError(err), msg).not.toBe(t("error.programPartLoadFailed"));
    }
  });

  it("recognizes Chrome, Firefox, and Safari WebAssembly and module load errors", () => {
    const browserLoadErrors = [
      "TypeError: Failed to execute 'compile' on 'WebAssembly': HTTP status code is not ok",
      "TypeError: Failed to execute 'instantiateStreaming' on 'WebAssembly': HTTP status code is not ok",
      "TypeError: WebAssembly: Response has unsupported MIME type 'text/html' expected 'application/wasm'",
      "WebAssembly.Module(): expected magic word 00 61 73 6d, found 3c 21 64 6f @+0",
      "WebAssembly.instantiate(): Wasm decoding failed: expected magic word 00 61 73 6d",
      "WebAssembly.instantiate(): Compiling function #42 failed: invalid opcode",
      "TypeError: Response has unsupported MIME type",
      'TypeError: Loading module from "https://layerling.com/_next/static/chunks/app.js" was blocked because of a disallowed MIME type ("text/html").',
      'Aborted([Exception... "Failure"  nsresult: "0x80004005 (NS_ERROR_FAILURE)"  location: "JS frame :: https://layerling.com/manifold.js :: readBinary :: line 1"  data: no])',
      "TypeError: 'text/html' is not a valid JavaScript MIME type.",
      "LinkError: import object field 'env' is not an Object",
      "Aborted(wasm streaming compile failed: TypeError: Failed to fetch)",
      "Aborted(wasm validation error: at offset 0: failed to match magic number)",
    ];
    for (const msg of browserLoadErrors) {
      expect(isProgramLoadErrorMessage(msg), msg).toBe(true);
      expect(isProgramLoadError(new Error(msg)), msg).toBe(true);
      expect(isWasmMemoryFaultMessage(msg, "RuntimeError"), msg).toBe(false);
      expect(localizedError(msg), msg).toBe(t("error.programPartLoadFailed"));
    }
  });

  it("produces 0 false positives across 10,000 seeded ordinary, body, OOM, and user-server errors", () => {
    const fixedOrdinary = [
      "Not manifold",
      "NotManifold",
      "Mesh is open or non-manifold. Repair it first.",
      "This mesh has 25000 triangles; interactive edge treatment stops at 6000",
      "The body is too large for a layerling project file",
      "Array buffer allocation failed",
      "RangeError: WebAssembly.instantiate(): Out of memory: Cannot allocate Wasm memory for new instance",
      "RangeError: WebAssembly.Memory(): could not allocate memory",
      "Aborted()",
      "Aborted(OOM)",
      "Aborted(out of memory)",
      "Aborted(Cannot enlarge memory arrays to size 268435456 bytes)",
      "memory access out of bounds",
      "unreachable executed",
      "TypeError: Failed to fetch",
      "TypeError: Load failed",
      "TypeError: NetworkError when attempting to fetch resource.",
      "The user aborted a request.",
      "HTTP 502 Bad Gateway",
      "HTTP 404 Not Found",
      "HTTP 403 Forbidden",
      "Shared project storage is disabled",
      "Shared projects only accept same-origin requests",
      "A project of that name is already in that folder",
      "Could not save shared project (503)",
      "Request refused by server at https://my-nas.local/store.php",
      "WebAssembly.Exception",
      "makeBox: Standard_DomainError",
      "fuse: unreachable",
      "The CAD kernel could not complete this edge treatment",
    ];
    for (const msg of fixedOrdinary) {
      expect(isProgramLoadErrorMessage(msg), msg).toBe(false);
    }

    const rng = mulberry32(38192026);
    const prefixes = [
      "",
      "Error: ",
      "TypeError: ",
      "RangeError: ",
      "WebAssembly.RuntimeError: ",
      "OcctError: ",
      "fuse: ",
      "cut: ",
      "shell: ",
      "HTTP ",
    ];
    const stems = [
      "Failed to fetch",
      "Load failed",
      "NetworkError when attempting to fetch resource.",
      "Request failed with status 502",
      "Request failed with status 404",
      "Connection refused to https://nas.local/store.php",
      "Could not save shared project",
      "Not manifold",
      "The solid is not closed",
      "Body exceeds triangle limit",
      "Out of memory",
      "Cannot enlarge memory",
      "bad_alloc",
      "memory access out of bounds",
      "index out of bounds",
      "unreachable",
      "Aborted()",
      "Aborted(OOM)",
      "Aborted(wasm trap: unreachable)",
      "Aborted(wasm memory access out of bounds)",
      "Aborted(wasm function signature mismatch)",
      "WebAssembly.instantiate(): Out of memory: cannot allocate memory",
      "The profile outline is not closed",
      "STL file is truncated or corrupt",
      "3MF file could not be unzipped",
      "STEP file has no solid geometry",
      "QuotaExceededError: storage full",
    ];
    const tails = [
      "",
      " (502)",
      " (404)",
      " for part bracket.stl",
      " at https://192.168.1.5:3000/api/shared-projects",
      " after 30000 ms",
      " on face 12",
      " with 184320 triangles",
      " (wasm heap 512 MB)",
    ];
    const firstHits: string[] = [];
    let falsePositives = 0;
    for (let i = 0; i < 10_000; i += 1) {
      const msg =
        prefixes[Math.floor(rng() * prefixes.length)] +
        stems[Math.floor(rng() * stems.length)] +
        tails[Math.floor(rng() * tails.length)];
      if (isProgramLoadErrorMessage(msg)) {
        falsePositives += 1;
        if (firstHits.length < 5) firstHits.push(msg);
      }
    }
    expect(falsePositives, firstHits.join(" | ")).toBe(0);
  });

  it("preserves name-only ChunkLoadError and wrapped cause errors in customFontErrorMessage and callers", async () => {
    const chunkByName = Object.assign(new Error("Loading 4711 failed"), { name: "ChunkLoadError" });
    const wrappedCause = new Error("could not prepare engine", {
      cause: new TypeError("Failed to fetch dynamically imported module: https://layerling.com/manifold.js"),
    });

    for (const lang of ["en", "de"] as const) {
      await setLanguage(lang);
      expect(customFontErrorMessage(chunkByName), `${lang}/chunkByName`).toBe(t("error.programPartLoadFailed"));
      expect(customFontErrorMessage(wrappedCause), `${lang}/wrappedCause`).toBe(t("error.programPartLoadFailed"));
    }

    // Callers that previously inspected only error.message or swallowed loadBackupZip chunk errors.
    const pageSrc = readFileSync(path.join(ROOT, "apps/web/src/app/page.tsx"), "utf8");
    const restoreIdx = pageSrc.indexOf("backupZip = await loadBackupZip();");
    expect(restoreIdx).toBeGreaterThan(-1);
    expect(pageSrc.slice(restoreIdx, restoreIdx + 320)).toContain("isProgramLoadError(error)");

    const dropZipIdx = pageSrc.indexOf("const { zipHoldsDesigns } = await loadBackupZip();");
    expect(dropZipIdx).toBeGreaterThan(-1);
    expect(pageSrc.slice(dropZipIdx, dropZipIdx + 500)).toContain("isProgramLoadError(error)");

    const sayIdx = pageSrc.indexOf("const sayServerFailure =");
    expect(sayIdx).toBeGreaterThan(-1);
    expect(pageSrc.slice(sayIdx, sayIdx + 420)).toContain("localizedThrownError(error)");

    for (const rel of [
      "apps/web/src/lib/editorBooleans.ts",
      "apps/web/src/lib/boltSplit.ts",
      "apps/web/src/lib/colorSplitShapes.ts",
    ]) {
      const src = readFileSync(path.join(ROOT, rel), "utf8");
      expect(src, rel).not.toContain("isProgramLoadErrorMessage(message)");
    }
  });
});
