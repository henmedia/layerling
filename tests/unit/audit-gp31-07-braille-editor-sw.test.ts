import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { LIBLOUIS_UEB_TABLES } from "@/lib/brailleLiblouis";
import { contentHash, precachePaths, serviceWorkerSource } from "../../scripts/generate-service-worker.mjs";

const root = process.cwd();
const editorPath = resolve(root, "apps/web/src/components/LayerlingEditor.tsx");

function sliceBetween(source: string, startAnchor: string, endAnchor: string): string {
  const start = source.indexOf(startAnchor);
  expect(start, `missing anchor: ${startAnchor}`).toBeGreaterThanOrEqual(0);
  const end = source.indexOf(endAnchor, start + startAnchor.length);
  expect(end, `missing end anchor after ${startAnchor}: ${endAnchor}`).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("Audit gp31-07: LayerlingEditor Braille backfill, exports, races, SW & LGPL completeness", () => {
  it("backfills grouped Grade 2 Braille shapes and preserves openGroupHistory fingerprints", () => {
    const src = readFileSync(editorPath, "utf8");
    const backfill = sliceBetween(src, "const brailleBackfillFailedKeyRef", "const lastHistoryChangeRef");
    expect(backfill).toContain("hasMissingGrade2BrailleCells");
    expect(backfill).toContain("missingGrade2BrailleKey");
    expect(backfill).toContain("fillMissingGrade2BrailleCells");
    expect(backfill).toContain("openGroupHistoryRef.current");
    expect(backfill).toContain("pruneOpenGroupHistory");
  });

  it("guards startCruise, stopCruise and addShape against stale liblouis loads and unmount", () => {
    const src = readFileSync(editorPath, "utf8");
    const cruiseBlock = sliceBetween(src, "const brailleCruiseReqRef", "const busyBodyPanel =");
    expect(cruiseBlock).toContain("brailleCruiseReqRef.current");
    expect(cruiseBlock).toContain("geometryAbortRef.current?.signal.aborted");
    const stopIdx = cruiseBlock.indexOf("const stopCruise =");
    const reqBumpInStop = cruiseBlock.indexOf("brailleCruiseReqRef.current += 1", stopIdx);
    const earlyReturnInStop = cruiseBlock.indexOf("if (!cruiseAssetRef.current", stopIdx);
    expect(reqBumpInStop).toBeGreaterThan(stopIdx);
    expect(reqBumpInStop).toBeLessThan(earlyReturnInStop);

    const addBlock = sliceBetween(src, "const placeMadeShape =", "const dropCarried =");
    expect(addBlock).toContain("geometryAbortRef.current?.signal.aborted");
  });

  it("backfills grouped Grade 2 Braille shapes in all four export paths and guards MCP create/update", () => {
    const src = readFileSync(editorPath, "utf8");

    const exportDesignBlock = sliceBetween(src, "const { visible: rawSourceShapes, hiddenNote } = visibleExportShapes(source.shapes);", "const exportable = sourceShapes.filter");
    expect(exportDesignBlock).toContain("hasMissingGrade2BrailleCells");
    expect(exportDesignBlock).toContain("fillMissingGrade2BrailleCells");

    const stepBlock = sliceBetween(src, "const exportStepDesign = useCallback", "if (sourceShapes.length === 0 && hiddenNote)");
    expect(stepBlock).toContain("hasMissingGrade2BrailleCells");
    expect(stepBlock).toContain("fillMissingGrade2BrailleCells");

    const drawingBlock = sliceBetween(src, "const buildDrawing = useCallback", "const { generateDrawing } =");
    expect(drawingBlock).toContain("hasMissingGrade2BrailleCells");
    expect(drawingBlock).toContain("fillMissingGrade2BrailleCells");

    const mcpExportBlock = sliceBetween(src, "const scoped = ids.length ? selectionExportShapes", "if (format === \"step\")");
    expect(mcpExportBlock).toContain("hasMissingGrade2BrailleCells");
    expect(mcpExportBlock).toContain("fillMissingGrade2BrailleCells");

    const mcpCreateBlock = sliceBetween(src, "if (shape.kind === \"braille\") {", "if (shape.kind === \"pipeClamp\")");
    expect(mcpCreateBlock).toContain("projectInfoRef.current.projectId");

    const mcpUpdateBlock = sliceBetween(src, "if (target.kind === \"braille\"", "if (target.kind === \"vase\"");
    expect(mcpUpdateBlock).toContain("projectInfoRef.current.projectId");
    expect(mcpUpdateBlock).toContain("findShape(target.id)");
  });

  it("service worker precaches /liblouis/*, reuses unchanged files on update, refreshes changed ones, and serves ?retry=1 offline", async () => {
    const ORIGIN = "https://layerling.test";
    const files = new Map<string, string>([
      ["/", "html-v1"],
      ["/liblouis/liblouis.js", "js-v1"],
      ["/liblouis/liblouis.wasm", "wasm-v1"],
      ["/liblouis/tables/en-ueb-g2.ctb", "tbl-v1"],
    ]);
    let offline = false;
    const stores = new Map<string, Map<string, string>>();
    const network: string[] = [];

    const cacheFor = (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name)!;
      return {
        async match(path: string) {
          return store.has(path) ? new Response(store.get(path)) : undefined;
        },
        async put(path: string, response: Response) {
          store.set(path, await response.text());
        },
        async keys() {
          return [...store.keys()].map((p) => ({ url: ORIGIN + p }));
        },
        async delete(req: { url: string }) {
          return store.delete(req.url.slice(ORIGIN.length));
        },
      };
    };
    const caches = {
      open: async (name: string) => cacheFor(name),
      keys: async () => [...stores.keys()],
      delete: async (name: string) => stores.delete(name),
      async match(path: string, options?: { cacheName?: string }) {
        const names = options?.cacheName ? [options.cacheName] : [...stores.keys()];
        for (const name of names) {
          const hit = stores.get(name)?.has(path) ? new Response(stores.get(name)!.get(path)) : undefined;
          if (hit) return hit;
        }
        return undefined;
      },
    };
    const fetchMock = async (req: string | { url: string }) => {
      const url = typeof req === "string" ? req : req.url;
      const parsed = new URL(url, ORIGIN);
      network.push(parsed.pathname + parsed.search);
      if (offline) throw new Error("offline");
      return files.has(parsed.pathname) ? new Response(files.get(parsed.pathname)) : new Response("missing", { status: 404 });
    };
    class FakeRequest {
      url: string;
      constructor(url: string) {
        this.url = url;
      }
    }
    type Handler = (event: Record<string, unknown>) => void;
    let handlers = new Map<string, Handler>();
    const selfObj = {
      location: { origin: ORIGIN },
      addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
      skipWaiting: async () => undefined,
      clients: { claim: async () => undefined },
    };
    const install = async (version: string) => {
      handlers = new Map();
      const paths = [...files.keys()];
      const hashes = Object.fromEntries(paths.map((p) => [p, contentHash(Buffer.from(files.get(p)!))]));
      new Function("self", "caches", "fetch", "Request", "Response", serviceWorkerSource(version, paths, hashes))(
        selfObj, caches, fetchMock, FakeRequest, Response,
      );
      for (const stage of ["install", "activate"]) {
        const waits: Promise<unknown>[] = [];
        handlers.get(stage)?.({ waitUntil: (p: Promise<unknown>) => waits.push(p) });
        await Promise.all(waits);
      }
    };
    const request = async (pathAndQuery: string) => {
      let answer: Promise<Response> | undefined;
      handlers.get("fetch")?.({
        request: { method: "GET", url: ORIGIN + pathAndQuery, mode: "cors" },
        respondWith: (p: Promise<Response>) => {
          answer = p;
        },
      });
      const res = await (answer ?? fetchMock(ORIGIN + pathAndQuery));
      return { status: res.status, body: await res.text() };
    };

    // V1 install precaches all liblouis assets.
    expect(precachePaths(["liblouis/liblouis.js", "liblouis/liblouis.wasm", "liblouis/COPYING.LESSER", "liblouis/README.txt", "liblouis/tables/en-ueb-g2.ctb"])).toHaveLength(5);
    await install("v1");
    expect(stores.get("layerling-v1")?.get("/liblouis/liblouis.wasm")).toBe("wasm-v1");

    // Offline serves /liblouis/* AND /liblouis/liblouis.js?retry=1 from the precache.
    offline = true;
    expect((await request("/liblouis/liblouis.js")).body).toBe("js-v1");
    expect((await request("/liblouis/liblouis.js?retry=1")).body).toBe("js-v1");
    expect((await request("/liblouis/tables/en-ueb-g2.ctb")).body).toBe("tbl-v1");

    // V2 update: only "/" changes -> unchanged /liblouis/* files are copied by hash without re-fetching.
    offline = false;
    files.set("/", "html-v2");
    network.length = 0;
    await install("v2");
    expect(network).toEqual(["/"]);
    expect(stores.get("layerling-v2")?.get("/liblouis/liblouis.wasm")).toBe("wasm-v1");

    // V3 update: /liblouis/liblouis.wasm changes -> fetched fresh and served offline.
    files.set("/liblouis/liblouis.wasm", "wasm-v3");
    network.length = 0;
    await install("v3");
    expect(network).toEqual(["/liblouis/liblouis.wasm"]);
    offline = true;
    expect((await request("/liblouis/liblouis.wasm")).body).toBe("wasm-v3");
  });

  it("includes complete LGPL-2.1 licence, source offer and all 9 UEB tables in apps/web/public/liblouis/", () => {
    const dir = resolve(root, "apps/web/public/liblouis");
    expect(existsSync(resolve(dir, "liblouis.js"))).toBe(true);
    expect(existsSync(resolve(dir, "liblouis.wasm"))).toBe(true);
    for (const table of LIBLOUIS_UEB_TABLES) {
      expect(existsSync(resolve(dir, "tables", table)), `missing table ${table}`).toBe(true);
    }

    const copying = readFileSync(resolve(dir, "COPYING.LESSER"), "utf8");
    expect(copying).toContain("GNU LESSER GENERAL PUBLIC LICENSE");
    expect(copying).toContain("Version 2.1, February 1999");

    const readme = readFileSync(resolve(dir, "README.txt"), "utf8");
    expect(readme).toContain("liblouis 3.40.0");
    expect(readme).toContain("LGPL-2.1-or-later");
    expect(readme).toContain("COPYING.LESSER");
    expect(readme).toContain("https://github.com/liblouis/liblouis/releases/tag/v3.40.0");
    expect(readme).toContain("https://github.com/henmedia/layerling/blob/main/scripts/build-liblouis.mjs");

    const buildScript = readFileSync(resolve(root, "scripts/build-liblouis.mjs"), "utf8");
    expect(buildScript).toContain("https://github.com/liblouis/liblouis/releases/tag/v${version}");
    expect(buildScript).toContain("https://github.com/henmedia/layerling/blob/main/scripts/build-liblouis.mjs");
  });
});
