import { readFileSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { adapterForShapes } from "@/lib/adapterBody";
import { splitBoltForShape } from "@/lib/boltSplit";
import { LIBLOUIS_UEB_TABLES, loadLiblouis, translateBrailleGrade2 } from "@/lib/brailleLiblouis";
import {
  cadModifierUserErrorMessage,
  cadWorkerCouldNot,
  isCadModifierKernelExhausted,
  isCadModifierWasmMemoryFault,
} from "@/lib/cadModifierRuntime";
import { checkClearance } from "@/lib/clearanceCheck";
import { splitShapesByColors } from "@/lib/colorSplitShapes";
import { customFontErrorMessage } from "@/lib/customFontFile";
import {
  buildBlendShapeFromSelection,
  buildGroupedShapeFromSelection,
  buildHullShapeFromSelection,
  buildIntersectionShapeFromSelection,
  splitShapeByPlane,
  stretchShapeByPlane,
} from "@/lib/editorBooleans";
import { resetManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { articulateShapes } from "@/lib/flexiJoints";
import { LANGUAGES, setLanguage, t } from "@/lib/i18n";
import { isKernelMemoryFault, isWasmMemoryFaultMessage } from "@/lib/kernelFault";
import { checkLayers } from "@/lib/layerCheck";
import { loadProgramPart } from "@/lib/lazyPanel";
import { lidForShapes } from "@/lib/lidTool";
import { MESSAGES_EN } from "@/lib/messages.en";
import { importFailureReason } from "@/lib/modelImport";
import { analyseMoldForShapes, moldForShapes } from "@/lib/moldTool";
import { looksLikeMissingProgramFile } from "@/lib/newVersionWatch";
import { checkPrint } from "@/lib/printCheck";
import { isProgramLoadError, isProgramLoadErrorMessage } from "@/lib/programLoadError";
import { shellInsertForShapes } from "@/lib/shellInsertShapes";
import { localizedError, localizedErrorDetail, localizedThrownError } from "@/lib/userErrors";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const ROOT = process.cwd();
const PUBLIC_DIR = path.resolve(ROOT, "apps/web/public");
const PUBLIC_FILE_BASE = pathToFileURL(PUBLIC_DIR + path.sep).href;

type FailureMode = "ok" | "502-html" | "200-html" | "404-html" | "truncated" | "network-error";

const REAL_FILES: Record<string, { path: string; mime: string }> = {
  "/manifold.js": { path: path.join(PUBLIC_DIR, "manifold.js"), mime: "application/javascript" },
  "/manifold.wasm": { path: path.join(PUBLIC_DIR, "manifold.wasm"), mime: "application/wasm" },
  "/occt/index.js": { path: path.resolve(ROOT, "node_modules/occt-wasm/dist/index.js"), mime: "application/javascript" },
  "/occt/occt-wasm.js": { path: path.resolve(ROOT, "node_modules/occt-wasm/dist/occt-wasm.js"), mime: "application/javascript" },
  "/occt/occt-wasm.wasm": { path: path.resolve(ROOT, "node_modules/occt-wasm/dist/occt-wasm.wasm"), mime: "application/wasm" },
  "/liblouis/liblouis.js": { path: path.join(PUBLIC_DIR, "liblouis/liblouis.js"), mime: "application/javascript" },
  "/liblouis/liblouis.wasm": { path: path.join(PUBLIC_DIR, "liblouis/liblouis.wasm"), mime: "application/wasm" },
};
for (const table of LIBLOUIS_UEB_TABLES) {
  REAL_FILES[`/liblouis/tables/${table}`] = {
    path: path.join(PUBLIC_DIR, "liblouis/tables", table),
    mime: "text/plain; charset=utf-8",
  };
}

function makeBox(id: string, x: number, hole = false): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    color: "#cc2222",
    x,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    hole,
  });
}

function makeCyl(id: string, x: number, hole = false): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "cylinder",
    color: "#2255cc",
    x,
    z: 0,
    elevation: 0,
    size: 10,
    width: 10,
    depth: 10,
    height: 24,
    rotation: 0,
    hole,
  });
}

describe("Audit gp38-17: engine and program part load errors", () => {
  let server: http.Server;
  let baseUrl = "";
  let modeByPath: Record<string, FailureMode> = {};
  const origFetch = globalThis.fetch;
  const origXhr = (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest;
  const origProcessType = (process as { type?: string }).type;
  const origWindow = (globalThis as { window?: unknown }).window;

  const mapUrlToServer = (urlStr: string) => {
    if (urlStr.startsWith(PUBLIC_FILE_BASE)) return baseUrl + urlStr.slice(PUBLIC_FILE_BASE.length);
    return new URL(urlStr, baseUrl).href;
  };

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      const urlPath = (req.url ?? "/").split("?")[0];
      const mode = modeByPath[urlPath] ?? "ok";
      if (mode === "502-html") {
        res.writeHead(502, { "content-type": "text/html" });
        res.end("<!doctype html><html><body>502 Bad Gateway</body></html>");
        return;
      }
      if (mode === "404-html") {
        res.writeHead(404, { "content-type": "text/html" });
        res.end("<!doctype html><html><body>404 Not Found</body></html>");
        return;
      }
      if (mode === "200-html") {
        res.writeHead(200, { "content-type": "text/html" });
        res.end("<!doctype html><html><body>Captive Portal Login</body></html>");
        return;
      }
      const entry = REAL_FILES[urlPath];
      if (!entry) {
        res.writeHead(404);
        res.end("missing");
        return;
      }
      const bytes = readFileSync(entry.path);
      if (mode === "truncated") {
        res.writeHead(200, { "content-type": entry.mime });
        res.end(bytes.subarray(0, 100));
        return;
      }
      res.writeHead(200, { "content-type": entry.mime });
      res.end(bytes);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const address = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${address.port}/`;

    // Force Emscripten modules onto their browser fetch/instantiate path while keeping Node file:// ESM import.
    (process as { type?: string }).type = "renderer";
    (globalThis as { window?: unknown }).window = {
      location: { href: PUBLIC_FILE_BASE, origin: baseUrl.slice(0, -1) },
      dispatchEvent: () => true,
    };
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const mapped = mapUrlToServer(urlStr);
      const pathname = new URL(mapped).pathname;
      if (modeByPath[pathname] === "network-error") throw new TypeError("Failed to fetch");
      return origFetch(mapped, init);
    }) as typeof fetch;
    // Emscripten uses XMLHttpRequest for file:// locateFile URLs in browser mode; bridge it to our HTTP fetch.
    (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest = class FetchBackedXhr {
      responseType = "";
      status = 0;
      response: ArrayBuffer | null = null;
      onload: (() => void) | null = null;
      onerror: ((err: unknown) => void) | null = null;
      private url = "";
      open(_method: string, url: string) {
        this.url = url;
      }
      send() {
        void globalThis
          .fetch(this.url)
          .then(async (res) => {
            this.status = res.status;
            this.response = await res.arrayBuffer();
            this.onload?.();
          })
          .catch((err) => {
            this.onerror?.(err);
          });
      }
    };
  });

  afterEach(async () => {
    modeByPath = {};
    await setLanguage("en");
  });

  afterAll(async () => {
    modeByPath = {};
    resetManifoldRuntime();
    globalThis.fetch = origFetch;
    if (origXhr === undefined) delete (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest;
    else (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest = origXhr;
    (process as { type?: string }).type = origProcessType;
    if (origWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = origWindow;
    await setLanguage("en");
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  describe("single classifier preserves body and out-of-memory errors", () => {
    it("classifies WASM, engine script, Braille table and chunk load errors in one place", () => {
      const loadMessages = [
        "Aborted(both async and sync fetching of the wasm failed). Build with -sASSERTIONS for more info.",
        "Aborted(CompileError: WebAssembly.instantiate(): expected magic word 00 61 73 6d, found 3c 21 64 6f @+0). Build with -sASSERTIONS for more info.",
        'Aborted(CompileError: WebAssembly.instantiate(): section (code 1, "Type") extends past end of the module). Build with -sASSERTIONS for more info.',
        "Aborted(NetworkError: Failed to execute 'send' on 'XMLHttpRequest'). Build with -sASSERTIONS for more info.",
        "Failed to fetch dynamically imported module: https://layerling.com/manifold.js",
        "Loading chunk 4711 failed.",
        "Loading CSS chunk 12 failed.",
        "Failed to load chunk /_next/static/chunks/0a1b.js from module 4711",
        "error loading dynamically imported module: https://layerling.com/occt/1.0/index.js",
        "Importing a module script failed.",
        "Could not load liblouis table en-ueb-g2.ctb (502)",
        "Could not load liblouis table en-ueb-g2.ctb",
      ];
      for (const message of loadMessages) {
        expect(isProgramLoadErrorMessage(message), message).toBe(true);
        expect(looksLikeMissingProgramFile(message), message).toBe(true);
        const wasmRuntimeErr = new WebAssembly.RuntimeError(message);
        expect(isProgramLoadError(wasmRuntimeErr), message).toBe(true);
        expect(isWasmMemoryFaultMessage(message, "RuntimeError"), message).toBe(false);
        expect(isKernelMemoryFault(wasmRuntimeErr), message).toBe(false);
        expect(isCadModifierKernelExhausted(message, "RuntimeError"), message).toBe(false);
        expect(isCadModifierWasmMemoryFault(message, "RuntimeError"), message).toBe(false);
        expect(cadWorkerCouldNot(wasmRuntimeErr), message).toBe(false);
      }
    });

    it("keeps body, memory, worker and generic network errors separate", async () => {
      const nonLoadErrors = [
        "Not manifold",
        "Aborted()",
        "Aborted(OOM)",
        "memory access out of bounds",
        "unreachable",
        "WebAssembly.Exception",
        "The CAD worker could not start",
        "The CAD kernel could not complete this edge treatment",
        "This mesh has 9000 triangles; interactive edge treatment stops at 6000",
        "TypeError: Failed to fetch",
        "TypeError: Load failed",
        "NetworkError when attempting to fetch resource.",
      ];
      for (const message of nonLoadErrors) {
        expect(isProgramLoadErrorMessage(message), message).toBe(false);
      }
      expect(isWasmMemoryFaultMessage("Aborted()", "RuntimeError")).toBe(true);
      expect(isWasmMemoryFaultMessage("Aborted(OOM)", "RuntimeError")).toBe(true);
      expect(isWasmMemoryFaultMessage("memory access out of bounds", "RuntimeError")).toBe(true);
      expect(isCadModifierKernelExhausted("etwas ganz anderes", "RuntimeError")).toBe(true);

      await setLanguage("de");
      expect(localizedError("Not manifold")).toBe(t("error.meshOpen"));
      expect(localizedError("Aborted()")).toBe(t("error.outOfMemory"));
      expect(localizedError("Aborted(OOM)")).toBe(t("error.outOfMemory"));
      expect(localizedError("The CAD worker could not start")).toBe(t("edge.errorWorkerFailed"));
      expect(localizedError("This mesh has 9000 triangles; interactive edge treatment stops at 6000")).toBe(
        t("status.meshTooDense", { triangles: "9.000", limit: "6.000" }),
      );
      expect(localizedErrorDetail("Aborted(OOM)")).toBe(t("error.outOfMemory"));
    });
  });

  describe("translated message across all 28 interface languages", () => {
    it("exists in every language, names layerling, translates worker English fallback and is idempotent", async () => {
      const enSentence = MESSAGES_EN["error.programPartLoadFailed"];
      expect(enSentence).toContain("layerling");
      const seen = new Set<string>();
      for (const language of LANGUAGES) {
        await setLanguage(language);
        const sentence = t("error.programPartLoadFailed");
        expect(sentence, language).toBeTruthy();
        expect(sentence, language).toContain("layerling");
        if (language !== "en") {
          expect(sentence, `${language} must not fall back to English`).not.toBe(enSentence);
        }
        // Main thread re-localizing an English worker message (when worker could not load the language chunk).
        expect(localizedError(enSentence), language).toBe(sentence);
        expect(localizedErrorDetail(enSentence), language).toBe(sentence);
        // Idempotent when passed through localizedError more than once.
        expect(localizedError(sentence), language).toBe(sentence);
        seen.add(sentence);
      }
      expect(seen.size).toBe(LANGUAGES.length);
    }, 30_000);
  });

  describe("real failing HTTP fetches and recovery without reload", () => {
    it("manifold.wasm: every failure mode translates cleanly in en and de and recovers without reload", async () => {
      // 1. Direct HTTP wasm URL (exact browser WebAssembly.instantiateStreaming + fetch path)
      const manifoldFactory = (
        await import(/* webpackIgnore: true */ pathToFileURL(path.join(PUBLIC_DIR, "manifold.js")).href)
      ).default;
      for (const mode of ["502-html", "200-html", "404-html", "truncated", "network-error"] as FailureMode[]) {
        modeByPath = { "/manifold.wasm": mode };
        let caught: unknown = null;
        try {
          await manifoldFactory({ locateFile: () => `${baseUrl}manifold.wasm` });
        } catch (err) {
          caught = err;
        }
        expect(caught, `manifold.wasm ${mode} should fail`).toBeInstanceOf(Error);
        const raw = (caught as Error).message;
        expect(raw, `manifold.wasm ${mode} raw`).toMatch(/Aborted\(/);
        expect(isProgramLoadError(caught), `manifold.wasm ${mode}`).toBe(true);
        expect(isKernelMemoryFault(caught), `manifold.wasm ${mode}`).toBe(false);

        for (const lang of ["en", "de"] as const) {
          await setLanguage(lang);
          const expected = t("error.programPartLoadFailed");
          expect(localizedError(raw), `${lang}/${mode}`).toBe(expected);
          expect(localizedErrorDetail(raw), `${lang}/${mode}`).toBe(expected);
          expect(localizedThrownError(caught), `${lang}/${mode}`).toBe(expected);
          expect(localizedError(raw)).not.toMatch(/Aborted\(|WebAssembly|CompileError/i);
        }
      }

      // 2. Real tool functions via getManifoldRuntime() under real 502 and 200-HTML responses
      setManifoldAssetBase(PUBLIC_FILE_BASE);
      resetManifoldRuntime();
      await setLanguage("de");
      const deExpected = t("error.programPartLoadFailed");
      const boxA = makeBox("box-a", 0);
      const cylHole = makeCyl("cyl-h", 0, true);
      const boxB = makeBox("box-b", 10);
      const screw = canonicalizeShape({
        id: "screw-1",
        name: "Screw",
        kind: "thread",
        threadRole: "screw",
        color: "#cc2222",
        x: 0,
        z: 0,
        elevation: 0,
        size: 10,
        width: 10,
        depth: 10,
        height: 30,
        rotation: 0,
      });

      for (const mode of ["502-html", "200-html"] as FailureMode[]) {
        modeByPath = { "/manifold.wasm": mode };

        const grouped = await buildGroupedShapeFromSelection([boxA, cylHole], 500_000);
        expect(grouped.group).toBeNull();
        expect(grouped.failureNotice, `group/${mode}`).toBe(deExpected);

        const inter = await buildIntersectionShapeFromSelection([boxA, cylHole], 500_000);
        expect(inter.group).toBeNull();
        expect(inter.failureNotice, `intersection/${mode}`).toBe(deExpected);

        const hull = await buildHullShapeFromSelection([boxA, boxB], 500_000);
        expect(hull.group).toBeNull();
        expect(hull.failureNotice, `hull/${mode}`).toBe(deExpected);

        await expect(buildBlendShapeFromSelection([boxA, boxB], 500_000)).rejects.toSatisfy((err: unknown) =>
          isProgramLoadError(err) && localizedThrownError(err) === deExpected,
        );

        const split = await splitShapeByPlane(boxA, { axis: "x", normal: [1, 0, 0], position: 0 });
        expect(split.parts).toBeNull();
        expect(split.error, `split/${mode}`).toBe(deExpected);

        const stretched = await stretchShapeByPlane(boxA, { axis: "x", normal: [1, 0, 0], position: 0 }, 5);
        expect(stretched.parts).toBeNull();
        expect(stretched.error, `stretch/${mode}`).toBe(deExpected);

        const colorSplit = await splitShapesByColors([
          canonicalizeShape({ ...boxA, color: "#cc2222" }),
          canonicalizeShape({ ...boxB, color: "#2255cc" }),
        ]);
        expect(colorSplit.parts).toBeNull();
        if (colorSplit.parts === null) expect(colorSplit.error, `colorSplit/${mode}`).toBe(deExpected);

        const adapter = await adapterForShapes([makeBox("a1", -20), makeBox("a2", 20)], {});
        expect(adapter.adapter).toBeNull();
        if (adapter.adapter === null) expect(adapter.error, `adapter/${mode}`).toBe(deExpected);

        const flexi = await articulateShapes([makeBox("f1", 0)], { count: 2 });
        expect(flexi.links).toBeNull();
        if (flexi.links === null) expect(flexi.error, `flexi/${mode}`).toBe(deExpected);

        const lid = await lidForShapes([boxA], {});
        expect(lid.lid).toBeNull();
        if (lid.lid === null) expect(lid.error, `lid/${mode}`).toBe(deExpected);

        const mold = await moldForShapes([boxA], {});
        expect(mold.parts).toBeNull();
        if (mold.parts === null) expect(mold.error, `mold/${mode}`).toBe(deExpected);

        const moldAnalysis = await analyseMoldForShapes([boxA], {});
        expect(moldAnalysis.analysis).toBeNull();
        if ("error" in moldAnalysis) expect(moldAnalysis.error, `moldAnalyse/${mode}`).toBe(deExpected);
        else expect.unreachable(`moldAnalyse/${mode} should return an error`);

        const bolt = await splitBoltForShape(screw);
        expect(bolt.parts).toBeNull();
        if (bolt.parts === null) expect(bolt.error, `boltSplit/${mode}`).toBe(deExpected);

        const insert = await shellInsertForShapes(boxA, boxA, { name: "ins", rule: undefined });
        expect(insert).toEqual({ error: "load" });

        await expect(checkClearance([boxA, boxB])).rejects.toSatisfy(
          (err: unknown) => isProgramLoadError(err) && localizedThrownError(err) === deExpected,
        );
        await expect(checkPrint([boxA])).rejects.toSatisfy(
          (err: unknown) => isProgramLoadError(err) && localizedThrownError(err) === deExpected,
        );
        await expect(checkLayers([boxA])).rejects.toSatisfy(
          (err: unknown) => isProgramLoadError(err) && localizedThrownError(err) === deExpected,
        );
      }

      // 3. Recovery WITHOUT reload or manual reset: server answers 200 again -> grouping works immediately
      modeByPath = {};
      const recovered = await buildGroupedShapeFromSelection([boxA, cylHole], 500_000);
      expect(recovered.group).not.toBeNull();
      expect(recovered.group!.id).toContain("grouped-manifold-cut");
      expect(recovered.group!.importedMesh?.triangleCount ?? 0).toBeGreaterThan(0);
    }, 60_000);

    it("occt-wasm: every failure mode translates cleanly without memory-fault misclassification and recovers without reload", async () => {
      const occtIndex = await import(
        /* webpackIgnore: true */ pathToFileURL(path.resolve(ROOT, "node_modules/occt-wasm/dist/index.js")).href
      );
      const occtMod = await import(
        /* webpackIgnore: true */ pathToFileURL(path.resolve(ROOT, "node_modules/occt-wasm/dist/occt-wasm.js")).href
      );
      for (const mode of ["502-html", "200-html", "404-html", "truncated", "network-error"] as FailureMode[]) {
        modeByPath = { "/occt/occt-wasm.wasm": mode };
        let caught: unknown = null;
        try {
          const kernel = await occtIndex.OcctKernel.init({
            createModule: occtMod.default,
            wasm: `${baseUrl}occt/occt-wasm.wasm`,
          });
          kernel[Symbol.dispose]?.();
        } catch (err) {
          caught = err;
        }
        expect(caught, `occt ${mode} should fail`).toBeInstanceOf(Error);
        const err = caught as Error;
        expect(isProgramLoadError(err), `occt ${mode}`).toBe(true);
        expect(isKernelMemoryFault(err), `occt ${mode}`).toBe(false);
        expect(isCadModifierKernelExhausted(err.message, err.name), `occt ${mode}`).toBe(false);
        expect(isCadModifierWasmMemoryFault(err.message, err.name), `occt ${mode}`).toBe(false);

        for (const lang of ["en", "de"] as const) {
          await setLanguage(lang);
          const expected = t("error.programPartLoadFailed");
          expect(cadModifierUserErrorMessage(err.message), `cadModifier/${lang}/${mode}`).toBe(expected);
          expect(localizedError(err.message), `localized/${lang}/${mode}`).toBe(expected);
        }
      }

      // Recovery WITHOUT reload: server answers 200 again -> OCCT kernel builds a real 10x10x10 solid
      modeByPath = {};
      const kernel = await occtIndex.OcctKernel.init({
        createModule: occtMod.default,
        wasm: `${baseUrl}occt/occt-wasm.wasm`,
      });
      try {
        const box = kernel.makeBox(10, 10, 10);
        expect(kernel.getVolume(box)).toBeCloseTo(1000, 1);
      } finally {
        kernel.releaseAll();
        kernel[Symbol.dispose]?.();
      }
    }, 60_000);

    it("liblouis: wasm and table fetch failures are recognized and Grade 2 translation recovers without reload", async () => {
      const failures: Array<[string, Record<string, FailureMode>]> = [
        ["wasm-502", { "/liblouis/liblouis.wasm": "502-html" }],
        ["wasm-200-html", { "/liblouis/liblouis.wasm": "200-html" }],
        ["wasm-truncated", { "/liblouis/liblouis.wasm": "truncated" }],
        ["wasm-network", { "/liblouis/liblouis.wasm": "network-error" }],
        ["table-502", { "/liblouis/tables/en-ueb-g2.ctb": "502-html" }],
        ["table-network", { "/liblouis/tables/en-ueb-g2.ctb": "network-error" }],
      ];
      for (const [label, modes] of failures) {
        modeByPath = modes;
        let caught: unknown = null;
        try {
          await loadLiblouis();
        } catch (err) {
          caught = err;
        }
        expect(caught, `liblouis ${label} should fail`).toBeInstanceOf(Error);
        expect(isProgramLoadError(caught), `liblouis ${label}`).toBe(true);
        for (const lang of ["en", "de"] as const) {
          await setLanguage(lang);
          expect(localizedThrownError(caught), `${lang}/${label}`).toBe(t("error.programPartLoadFailed"));
        }
      }

      // Recovery WITHOUT reload: server answers 200 again -> Grade 2 Braille translation succeeds
      modeByPath = {};
      const translated = await translateBrailleGrade2("the quick");
      expect(translated.cells.length).toBeGreaterThan(0);
      expect(translated.cells).toMatch(/[\u2800-\u283F]/);
    }, 60_000);

    it("lazy program parts, custom font loader and STEP import failures translate cleanly and recover without reload", async () => {
      // loadProgramPart: fails while server is down, succeeds on next call once server responds
      let calls = 0;
      const chunkErr = new TypeError("Failed to fetch dynamically imported module: https://layerling.com/_next/static/chunks/4711.js");
      const loader = vi.fn(async () => {
        calls += 1;
        if (calls <= 2) throw chunkErr;
        return { ready: true };
      });
      await setLanguage("de");
      await expect(loadProgramPart(loader)).rejects.toSatisfy(
        (err: unknown) => isProgramLoadError(err) && localizedThrownError(err) === t("error.programPartLoadFailed"),
      );
      expect(calls).toBe(2);
      expect(await loadProgramPart(loader)).toEqual({ ready: true });
      expect(calls).toBe(3);

      // customFontErrorMessage: does not wrap load errors in "Could not read font..."
      expect(customFontErrorMessage(chunkErr)).toBe(t("error.programPartLoadFailed"));

      // importFailureReason (used on UI for modelImport failures whose reason is stored in English for MCP)
      expect(importFailureReason({ fileName: "part.step", reason: MESSAGES_EN["error.programPartLoadFailed"] })).toBe(
        t("error.programPartLoadFailed"),
      );
    });
  });

  describe("retry cache-busting and no page reload", () => {
    it("retries dynamic engine script imports with ?retry= so browser module cache cannot stay poisoned", () => {
      for (const rel of [
        "apps/web/src/lib/editorMeshCore.ts",
        "apps/web/src/lib/brepKernel.ts",
        "apps/web/src/lib/brailleLiblouis.ts",
        "apps/web/src/workers/cadModifier.worker.ts",
        "apps/web/src/workers/sketchCad.worker.ts",
      ]) {
        const source = readFileSync(path.resolve(ROOT, rel), "utf8");
        expect(source, rel).toMatch(/\?retry=\$/);
      }
    });

    it("never reloads or navigates the page when handling program load errors", () => {
      for (const rel of [
        "apps/web/src/lib/programLoadError.ts",
        "apps/web/src/lib/userErrors.ts",
        "apps/web/src/lib/kernelFault.ts",
        "apps/web/src/lib/newVersionWatch.ts",
        "apps/web/src/lib/editorMeshCore.ts",
        "apps/web/src/lib/brepKernel.ts",
        "apps/web/src/lib/brailleLiblouis.ts",
        "apps/web/src/lib/editorBooleans.ts",
        "apps/web/src/workers/cadModifier.worker.ts",
        "apps/web/src/workers/sketchCad.worker.ts",
      ]) {
        const source = readFileSync(path.resolve(ROOT, rel), "utf8");
        expect(source, rel).not.toMatch(/location\.(reload|assign|replace|href\s*=)/);
      }
    });
  });
});
