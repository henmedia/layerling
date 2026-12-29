import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildVase } from "@/lib/vase/vase-geometry.mjs";
import {
  isPictureLeaf,
  isPicturePattern,
  loadPatternMaps,
  patternMapsLoaded,
  patternPreview,
  resetPatternMaps,
} from "@/lib/vase/vase-patterns.mjs";
import {
  ensureVasePatternMaps,
  historyNeedsVasePatternMaps,
  resetVasePatternMapsStateForTests,
  shapeNeedsVasePatternMaps,
  shapesNeedVasePatternMaps,
  valueNeedsVasePatternMaps,
  vaseNeedsPatternMaps,
} from "@/lib/vasePatternMaps";
import { fittedVaseMesh, releaseIdleVaseWorker, vaseShapePatchOffThread } from "@/lib/vaseShape";
import { normalizeVaseSettings } from "@/lib/vaseSettings";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

describe("vase pattern maps loaded on demand", () => {
  afterEach(async () => {
    resetPatternMaps();
    resetVasePatternMapsStateForTests();
    releaseIdleVaseWorker();
    await ensureVasePatternMaps();
  });

  it("identifies picture patterns and picture leaves without loading the maps chunk", () => {
    resetPatternMaps();
    resetVasePatternMapsStateForTests();
    expect(patternMapsLoaded()).toBe(false);

    expect(isPicturePattern("blueten")).toBe(true);
    expect(isPicturePattern("adern")).toBe(true);
    expect(isPicturePattern("bild")).toBe(true);
    expect(isPicturePattern("ziegel")).toBe(false);
    expect(isPicturePattern("keine")).toBe(false);

    expect(isPictureLeaf("ginkgo")).toBe(true);
    expect(isPictureLeaf("weide")).toBe(true);
    expect(isPictureLeaf("tulpe")).toBe(false);
    expect(isPictureLeaf("eigen")).toBe(false);

    expect(vaseNeedsPatternMaps({ effect: "blueten" })).toBe(true);
    expect(vaseNeedsPatternMaps({ effect: "blaetter", leafShape: "ginkgo" })).toBe(true);
    expect(vaseNeedsPatternMaps({ effect: "blaetter", leafShape: "tulpe" })).toBe(false);
    expect(vaseNeedsPatternMaps({ effect: "blaetter", leafShape: "eigen" })).toBe(false);
    expect(vaseNeedsPatternMaps({ effect: "bild" })).toBe(false);
    expect(vaseNeedsPatternMaps({ effect: "ziegel" })).toBe(false);
    expect(vaseNeedsPatternMaps({ effect: "keine" })).toBe(false);

    const grouped = {
      id: "g1",
      kind: "group",
      groupedShapes: [{ id: "v1", kind: "vase", vase: { effect: "geflecht" } }],
    };
    expect(shapeNeedsVasePatternMaps(grouped)).toBe(true);
    expect(shapesNeedVasePatternMaps([grouped])).toBe(true);
    expect(historyNeedsVasePatternMaps([{ shapes: [] }, { shapes: [grouped] }])).toBe(true);
    expect(valueNeedsVasePatternMaps({ source: [grouped], options: { nozzle: 0.4 } })).toBe(true);
    expect(patternMapsLoaded()).toBe(false);
  });

  it("refuses to silently build or cache a smooth body when a picture pattern or leaf is requested before maps load", async () => {
    resetPatternMaps();
    resetVasePatternMapsStateForTests();
    releaseIdleVaseWorker();

    // Non-picture vases (plain, computed, drawn leaf) still build without loading maps.
    expect(buildVase({ effect: "keine", quality: "entwurf" }, { positions: false }).triangleCount).toBeGreaterThan(0);
    expect(buildVase({ effect: "ziegel", quality: "entwurf" }, { positions: false }).triangleCount).toBeGreaterThan(0);
    expect(buildVase({ effect: "blaetter", leafShape: "tulpe", quality: "entwurf" }, { positions: false }).triangleCount).toBeGreaterThan(0);

    // Picture patterns and picture leaves throw instead of building a smooth body.
    expect(() => buildVase({ effect: "blueten", quality: "entwurf" }, { positions: false })).toThrow(/pattern maps/i);
    expect(() => buildVase({ effect: "blaetter", leafShape: "ginkgo", quality: "entwurf" }, { positions: false })).toThrow(/pattern maps/i);
    expect(() => patternPreview({ effect: "waben" }, 16, 16)).toThrow(/pattern maps/i);

    const shape = { id: "v-unloaded", width: 80, depth: 80, height: 120, vase: normalizeVaseSettings({ effect: "blueten", quality: "entwurf" }) };
    expect(() => fittedVaseMesh(shape)).toThrow(/pattern maps/i);

    // Once maps load, fittedVaseMesh builds the real patterned body (nothing smooth was cached).
    await ensureVasePatternMaps();
    const patterned = fittedVaseMesh(shape);
    const plain = fittedVaseMesh({ ...shape, id: "v-plain", vase: normalizeVaseSettings({ effect: "keine", quality: "entwurf" }) });
    expect(patterned.triangleCount).toBeGreaterThan(plain.triangleCount);
  });

  it("passes the numbers and triangles of a mesh by, and still finds a vase beside them", () => {
    let read = 0;
    const face = new Proxy([0, 1, 2], { get: (list, key, self) => { read += 1; return Reflect.get(list, key, self); } });
    const mesh = { positions: Array(9).fill(0), faces: Array(1000).fill(face) };
    expect(valueNeedsVasePatternMaps([mesh, { kind: "box" }])).toBe(false);
    expect(read).toBeLessThan(10);
    expect(valueNeedsVasePatternMaps([mesh, { groupedShapes: [{ kind: "vase", vase: { effect: "blueten" } }] }])).toBe(true);
  });

  it("keeps the running editor up when a pattern is picked in it and the design is saved", () => {
    // The page's own state learns of maps the editor loaded one draw later: the loader is asked as well.
    const page = readFileSync(new URL("../../apps/web/src/app/page.tsx", import.meta.url), "utf8");
    expect(page).toContain("(!activeDesignNeedsVaseMaps || vaseMapsLoaded || areVasePatternMapsReady())");
  });

  it("recovers cleanly after a failed map load so a retry succeeds", async () => {
    resetPatternMaps();
    resetVasePatternMapsStateForTests();

    const fail = vi.fn().mockRejectedValue(new Error("ChunkLoadError: Loading chunk vase-pattern-maps failed"));
    await expect(loadPatternMaps(fail)).rejects.toThrow(/ChunkLoadError/);
    expect(patternMapsLoaded()).toBe(false);

    // Retry succeeds with the real chunk.
    await loadPatternMaps();
    expect(patternMapsLoaded()).toBe(true);
    expect(buildVase({ effect: "kiesel", quality: "entwurf" }, { positions: false }).triangleCount).toBeGreaterThan(0);
  });

  it("loads pattern maps automatically during importLylProject and vaseShapePatchOffThread", async () => {
    await ensureVasePatternMaps();
    const patternedVase = {
      id: "vase-lyl",
      name: "Vase",
      kind: "vase",
      color: "#2e8b8b",
      x: 0,
      z: 0,
      elevation: 0,
      size: 80,
      width: 80,
      depth: 80,
      height: 120,
      rotation: 0,
      vase: normalizeVaseSettings({ effect: "rautenwelle", quality: "entwurf" }),
    } as unknown as WorkplaneShape;

    const bytes = await exportLylProject({
      projectName: "Patterned Vase",
      createdAt: 1,
      modifiedAt: 1,
      shapes: [patternedVase],
      notes: [],
      history: [],
      historyIndex: 0,
      assets: [],
      workspace: { units: "mm", scale: 1 } as never,
      snapGrid: 1,
      placementElevation: 0,
    });

    resetPatternMaps();
    resetVasePatternMapsStateForTests();
    releaseIdleVaseWorker();
    expect(patternMapsLoaded()).toBe(false);

    const restored = await importLylProject(bytes);
    expect(restored.shapes).toHaveLength(1);
    expect(patternMapsLoaded()).toBe(true);

    // Also verify vaseShapePatchOffThread loads maps asynchronously when unloaded.
    resetPatternMaps();
    resetVasePatternMapsStateForTests();
    releaseIdleVaseWorker();
    const applied = await new Promise<ReturnType<typeof Object.assign>>((resolve, reject) => {
      vaseShapePatchOffThread(
        { id: "v-off", width: 80, depth: 80, height: 120 },
        normalizeVaseSettings({ effect: "wellen", quality: "entwurf" }),
        resolve,
        { onError: reject },
      );
    });
    expect(patternMapsLoaded()).toBe(true);
    expect(applied.vase.effect).toBe("wellen");
  });
});
