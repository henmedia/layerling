// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { takeEditorBackupReminder } from "@/components/workplane/fileBackupEditor";
import { checkedHoleCut } from "@/lib/cadFuzzyCut";

const source = (file: string) => readFileSync(resolve(process.cwd(), "apps/web/src", file), "utf8");
const DAY = 24 * 60 * 60 * 1000;

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("with the browser's storage full", () => {
  const full = () => vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });

  it("the editor reminds of the backup once a day all the same", () => {
    const now = new Date(2026, 11, 24, 10).getTime();
    // A first visit long ago, noted while there was room.
    takeEditorBackupReminder({ kind: "never" }, now - 400 * DAY);
    for (const key of Object.keys(window.localStorage)) if (/shown/i.test(key)) window.localStorage.removeItem(key);
    full();
    expect(takeEditorBackupReminder({ kind: "never" }, now)).not.toBeNull();
    expect(takeEditorBackupReminder({ kind: "never" }, now + 60_000)).toBeNull();
    expect(takeEditorBackupReminder({ kind: "never" }, now + 5 * 60 * 60_000)).toBeNull();
    expect(takeEditorBackupReminder({ kind: "never" }, now + DAY)).not.toBeNull();
  });

  it("Firefox is still asked to keep the storage", async () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 Firefox/132.0", storage: { persisted: async () => false, persist } });
    full();
    vi.resetModules();
    const { requestPersistentStorage } = await import("@/lib/persistentStorage");
    await requestPersistentStorage();
    expect(persist).toHaveBeenCalledTimes(1);
  });
});

describe("a hole cut the kernel gives up on", () => {
  it("gives back every shape it made on the way", () => {
    const body = 1 as unknown as ShapeHandle;
    const hole = 2 as unknown as ShapeHandle;
    let next = 10;
    const alive = new Set<ShapeHandle>();
    const make = () => {
      const handle = (++next) as unknown as ShapeHandle;
      alive.add(handle);
      return handle;
    };
    const cad = {
      booleanOp: () => ({ result: make() }),
      cut: make,
      simplify: make,
      unifySameDomain: make,
      fixShape: make,
      copy: make,
      common: make,
      subShapeCount: () => 6,
      getSubShapes: () => [],
      getSurfaceArea: (shape: ShapeHandle) => {
        if (shape === hole) throw new Error("no surface");
        return 600;
      },
      getBoundingBox: () => ({ xmin: 0, xmax: 10, ymin: 0, ymax: 10, zmin: 0, zmax: 10 }),
      // Every way of cutting gives the body back as it was.
      getVolume: (shape: ShapeHandle) => (shape === hole ? 200 : 1000),
      release: (shape: ShapeHandle) => { alive.delete(shape); },
    } as unknown as OcctKernel;
    expect(() => checkedHoleCut(cad, body, hole, () => true, {}, true)).toThrow("no surface");
    expect([...alive]).toEqual([]);
  });
});

describe("what jsdom cannot run", () => {
  it("the text on a tag's back gives back the outline of every letter it writes into the STEP file", () => {
    const code = source("lib/stepExport.ts");
    const prisms = code.slice(code.indexOf("function textBackPrisms("), code.indexOf("function textBackPrisms(") + 1600);
    expect(prisms).toContain(".simplify(");
    expect(prisms.match(/\w+\.simplify\(/g)!.length).toBe(prisms.match(/keep\(\w+\.simplify\(/g)?.length ?? 0);
  });

  it("a sketch body's rebuild that waits for an open sketch stops waiting once the editor is closed", () => {
    const code = source("components/LayerlingEditor.tsx");
    for (const name of ["scheduleSketchFillUpdate", "scheduleRevolveShapeUpdate"]) {
      const start = code.indexOf(`const ${name} = useCallback(`);
      const wait = code.indexOf("const updateIn = (delay: number) =>", start);
      expect(start, name).toBeGreaterThan(-1);
      expect(code.slice(wait, wait + 280), name).toContain("if (editorClosedRef.current) return;");
    }
    const closing = code.indexOf("editorClosedRef.current = true;");
    expect(code.slice(closing, code.indexOf("}, []);", closing))).toContain("moldApplyAbortRef.current?.abort();");
  });
});
