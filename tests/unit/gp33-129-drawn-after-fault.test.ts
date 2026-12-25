import path from "node:path";
import { pathToFileURL } from "node:url";
import * as THREE from "three";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { flushGroupDisplayMerges, forgetGroupDisplayMeshes, rebuildShapes } from "@/components/workplane/viewportShapeObjects";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { groupedShape } from "@/lib/editorBooleans";
import { clearUnplacedMeshCache, getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { drawnWithManifold, forgetManifoldRuntime, loadedManifoldRuntime, manifoldBrokeOn, manifoldFaults } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { breakManifold } from "./breakManifold";

/*
 * Follow-up to gp33-123: shapes whose own code draws them plain after any error of the kernel said nothing of it. The
 * plain shape stood, the dead kernel stayed, and a plain group kept its separate parts, until something else was changed.
 */

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
vi.setConfig({ testTimeout: 60_000 });

const viewState = () => ({ scene: new THREE.Scene(), shapeLayer: new THREE.Group(), helperLayer: new THREE.Group(), shapeRecords: new Map(), sectionPlane: null, officialShapeLayerActive: false, needsRender: false }) as unknown as ThreeState;
/** What stands in the view for the shape: how many corners, and where they lie. */
function drawn(state: ThreeState, shape: WorkplaneShape) {
  rebuildShapes(state, [shape], []);
  const told: string[] = [];
  state.shapeRecords.get(shape.id)!.object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const at = child.geometry.getAttribute("position");
    let sum = 0;
    for (let index = 0; index < at.array.length; index += 1) sum += Math.abs(at.array[index]);
    told.push(`${at.count}:${sum.toFixed(2)}`);
  });
  return told.join(" ");
}
const freshKernel = () => vi.waitFor(() => expect(loadedManifoldRuntime()).not.toBeNull());

/** Settings that need the kernel, for kinds drawn without it as they come from the library. */
const KERNEL_SETTINGS: Partial<Record<string, Partial<WorkplaneShape>>> = {
  skadis: { skadisSnapLock: true },
  pipeClamp: { pipeClampParts: "twoHalves", pipeClampDiameter2: 20 },
  gridfinity: { gridfinityScoopBack: true, gridfinityScoopFront: true },
  roundedBox: { boxFrame: true, topBottomFillet: 2 },
  pictureFrame: { pictureFrame: { hangers: "two" } } as Partial<WorkplaneShape>,
};

const shapes: WorkplaneShape[] = [];
beforeAll(async () => {
  setLanguage("en");
  await loadTextFonts();
  for (const kind of new Set(toolbarShapeAssets.map((asset) => asset.kind))) {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
    // Its marks are drawn on a canvas, which is not there.
    if (kind === "ruler") continue;
    shapes.push(canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: `drawn-${kind}`, ...KERNEL_SETTINGS[kind] } as WorkplaneShape));
  }
});

describe("what is drawn with the kernel when it breaks", () => {
  beforeEach(() => {
    forgetGroupDisplayMeshes();
    clearUnplacedMeshCache();
    forgetManifoldRuntime();
    vi.stubGlobal("window", { location: { href: "http://localhost/" }, dispatchEvent: () => true });
  });
  afterAll(() => vi.unstubAllGlobals());

  it("is drawn whole again by a fresh one, for every shape of the library", async () => {
    const used: string[] = [];
    for (const shape of shapes) {
      forgetManifoldRuntime();
      const calls = breakManifold(await getManifoldRuntime(), Infinity);
      const whole = drawn(viewState(), shape);
      if (calls.calls === 0) continue;
      for (const at of [1, Math.ceil(calls.calls / 2), calls.calls]) {
        forgetManifoldRuntime();
        // Each break by itself: a shape that broke two kernels is drawn without one, which the next test is about.
        for (let other = 0; other < 64; other += 1) manifoldBrokeOn(`another ${other}`);
        const faults = manifoldFaults();
        breakManifold(await getManifoldRuntime(), at);
        const state = viewState();
        drawn(state, shape);
        await freshKernel();
        // Letters are kept once they are drawn: they do not ask the kernel again.
        if (manifoldFaults() > faults) used.push(shape.kind);
        expect(manifoldFaults(), `${shape.kind}, broken at call ${at}`).toBeLessThanOrEqual(faults + 1);
        expect(drawn(state, shape), `${shape.kind}, broken at call ${at}`).toBe(whole);
      }
    }
    expect([...new Set(used)].sort()).toEqual(["archPart", "braille", "brick", "cagedLadder", "entryStairs", "gratingPlatform", "gridfinity", "pictureFrame", "pipeClamp", "roundedBox", "skadis"]);
  });

  it("is drawn without the kernel once it broke two of them, not for ever anew", async () => {
    for (const kind of ["brick", "archPart", "skadis", "pictureFrame", "roundedBox"]) {
      const shape = { ...shapes.find((entry) => entry.kind === kind)!, id: `breaks-each-${kind}`, height: 33 };
      const state = viewState();
      const faults = manifoldFaults();
      const broken = new Set<unknown>();
      forgetManifoldRuntime();
      for (let round = 0; round < 5; round += 1) {
        const runtime = await getManifoldRuntime();
        if (!broken.has(runtime)) breakManifold(runtime, 1);
        broken.add(runtime);
        expect(drawn(state, shape), kind).not.toBe("");
        await freshKernel();
      }
      expect(manifoldFaults(), kind).toBe(faults + 2);
    }
  });

  it("does not leave a plain group in its parts, nor the group waiting behind it", async () => {
    const part = (id: string, x: number, height: number) => canonicalizeShape({ id, name: id, kind: "box", color: "#d41721", x, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height, rotation: 0 } as WorkplaneShape);
    const groups = ["one", "two"].map((id, index) => ({ ...groupedShape([part(`${id}-a`, 0, 11 + index), part(`${id}-b`, 5, 11 + index)])!, id }));
    const state = viewState();
    const inParts = () => groups.filter(({ id }) => state.shapeRecords.get(id)!.object.children.some((child) => child.userData.groupedShapeContent)).map(({ id }) => id);
    breakManifold(await getManifoldRuntime(), 1);
    rebuildShapes(state, groups, []);
    flushGroupDisplayMerges();
    rebuildShapes(state, groups, []);
    expect(inParts()).toEqual(["one", "two"]);
    await freshKernel();
    rebuildShapes(state, groups, []);
    flushGroupDisplayMerges();
    rebuildShapes(state, groups, []);
    expect(inParts()).toEqual([]);
  });

  it("keeps no stand-in for the export and the measures either", async () => {
    const shape = { ...shapes.find((entry) => entry.kind === "brick")!, id: "measured" };
    await getManifoldRuntime();
    const whole = meshForShape(shape)!.faces.length;
    clearUnplacedMeshCache();
    forgetManifoldRuntime();
    breakManifold(await getManifoldRuntime(), 1);
    try { meshForShape(shape); } catch { /* told as a memory fault */ }
    await getManifoldRuntime();
    expect(meshForShape(shape)!.faces.length).toBe(whole);
  });

  it("lets every other error through", async () => {
    await getManifoldRuntime();
    expect(() => drawnWithManifold("wrong", () => { throw new TypeError("wrong"); })).toThrow("wrong");
    expect(loadedManifoldRuntime()).not.toBeNull();
  });
});
