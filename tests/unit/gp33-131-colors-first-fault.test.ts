import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { coloredGroupAsPaintedBody, meshExportFileInColors, withGroupColorsAsPaint } from "@/components/workplane/groupColorsAsPaint";
import { getPartColoredMeshGeometry } from "@/components/workplane/viewportShapeObjects";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { clearUnplacedMeshCache, getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { forgetManifoldRuntime, loadedManifoldRuntime, madeToKeep, manifoldFaults, manifoldGiveUps, measuredForView } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { breakManifold } from "./breakManifold";

/*
 * The colours a cut group hands on when the kernel breaks for the first time of all (Antigravity, round 11 of the final
 * acceptance). A file of its own: nothing before it may have broken a kernel. The other states are in
 * gp33-131-stores-no-stand-in.test.ts.
 */

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
vi.setConfig({ testTimeout: 60_000 });

const box = (id: string, size: number, fields: Partial<WorkplaneShape> = {}) => canonicalizeShape({ id, name: id, kind: "box", color: "#1f6fd4", x: 0, z: 0, elevation: 0, size, width: size, depth: size, height: size, rotation: 0, ...fields } as WorkplaneShape);
let made = 0;

/** A clamp of two rings with a blue block at the second one, which is not there in its stand-in; new each time, so nothing is kept of it. */
async function group() {
  made += 1;
  const clamp = canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "pipeClamp")!, { x: 0, z: 0 }), id: `clamp-${made}`, pipeClampParts: "twoHalves", pipeClampDiameter2: 20 + made / 10, color: "#d41721" } as WorkplaneShape);
  const far = meshForShape(clamp).vertices.reduce((most, [, , z]) => Math.max(most, z), -Infinity);
  const joined = (await buildGroupedShapeFromSelection([clamp, box("block", 12, { z: far - 4 }), box("drill", 3, { z: far - 1, hole: true, elevation: -1, height: 40 })], 1e9)).group!;
  const cut = canonicalizeShape({ ...joined, multicolor: true });
  return { clamp, cut, bare: canonicalizeShape({ ...joined, id: "made", groupedShapes: undefined, groupOperation: undefined, multicolor: undefined } as WorkplaneShape) };
}

const counts = (shape: WorkplaneShape) => JSON.stringify((shape.paint ?? []).map(({ color, faces }) => [color, faces?.filter((_, at) => at % 2).reduce((sum, count) => sum + count, 0)]));
const refused = (error: unknown) => {
  expect(isKernelMemoryFault(error), String(error)).toBe(true);
  return "refused";
};
const outcome = (make: () => WorkplaneShape) => {
  try {
    return counts(make());
  } catch (error) {
    return refused(error);
  }
};

async function fresh() {
  clearUnplacedMeshCache();
  forgetManifoldRuntime();
  await getManifoldRuntime();
}

/** The whole file, to compare those of one group. */
const written = async (cut: WorkplaneShape) => {
  const file = await meshExportFileInColors([cut], "obj", "t") as unknown;
  return JSON.stringify(file, (_key, value) => (ArrayBuffer.isView(value) ? Array.from(value as Uint8Array).join() : value));
};

describe("a cut group's colours at the very first fault", () => {
  beforeAll(async () => {
    setLanguage("en");
    vi.stubGlobal("window", { location: { href: "http://localhost/" }, dispatchEvent: () => true });
    await getManifoldRuntime();
  });

  it("are those of its parts, or refused", async () => {
    const STEPS: Array<[string, (of: Awaited<ReturnType<typeof group>>) => WorkplaneShape]> = [
      ["as one painted body", ({ cut }) => madeToKeep(() => coloredGroupAsPaintedBody(cut))],
      ["on what a step made", ({ cut, bare }) => withGroupColorsAsPaint(cut, bare)],
    ];
    expect(manifoldFaults()).toBe(0);
    for (const [name, run] of STEPS) {
      const of = await group();
      clearUnplacedMeshCache();
      breakManifold(loadedManifoldRuntime()!, 1);
      expect(outcome(() => run(of)), name).toBe("refused");
      expect(manifoldGiveUps(), name).toBe(0);
      await fresh();
      const whole = outcome(() => run(of));
      expect(whole, name).toContain("#1f6fd4");
    }
  });

  it("go into a file as they are, or it says why not", async () => {
    await fresh();
    const { clamp, cut } = await group();
    const again = structuredClone(cut);
    const whole = await written(cut);
    // A kernel of its own: what the one before drew is not asked for again.
    await fresh();
    breakManifold(loadedManifoldRuntime()!, 1);
    // Another object of the same content: what was found for the first is not kept for it.
    expect(await written(again).catch(refused)).toBe("refused");
    // The view breaks two kernels on the clamp and draws the group with its stand-in; then a sound one is there.
    for (let faults = -1; faults !== manifoldFaults();) {
      faults = manifoldFaults();
      await fresh();
      breakManifold(loadedManifoldRuntime()!, 1);
      measuredForView(() => meshForShape(clamp));
    }
    await fresh();
    const drawn = structuredClone(cut);
    measuredForView(() => getPartColoredMeshGeometry(drawn));
    expect(await written(drawn)).toBe(whole);
  });
});
