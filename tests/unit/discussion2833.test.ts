import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { splitShapesByColors } from "@/lib/colorSplitShapes";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { headSection, type HeadCurve } from "@/lib/headShape";
import { setLanguage, t } from "@/lib/i18n";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { normalizePaintStroke, type PaintStroke } from "@/lib/paint";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #2833, from the 1.204 video: split by colour cuts a body painted with height bands flat along them, the
 * head's Neck width is the real neck for new heads (saved ones keep their curve), and the texts that were missing.
 */

let kernel: Awaited<ReturnType<typeof Module>>;
beforeAll(async () => {
  kernel = await Module();
  kernel.setup();
  rememberManifoldRuntime(kernel);
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await setLanguage("en", false);
});

const RED = "#e03131";
const BLUE = "#4dabf7";

function boxShape(paint: PaintStroke[]): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  const made = makeShapeFromAsset({ ...asset, name: "Box" }, { x: 0, z: 0, elevation: 0 }, { width: 20, depth: 20, height: 20 });
  return { ...made, id: "band-box", name: "Box", width: 20, depth: 20, height: 20, size: 20, color: BLUE, paint } as WorkplaneShape;
}

function solidOf(part: WorkplaneShape) {
  const mesh = meshForShape(part);
  const kernelMesh = new kernel.Mesh({ numProp: 3, vertProperties: new Float32Array(mesh.vertices.flat()), triVerts: new Uint32Array(mesh.faces.flat()) });
  kernelMesh.merge();
  return new kernel.Manifold(kernelMesh);
}

describe("split by colour along height bands", () => {
  it("cuts a band round the middle of a box flat: a straight ring between two flat halves", { timeout: 120_000 }, async () => {
    const band = normalizePaintStroke({ mode: "height", color: RED, size: [20, 20, 20], point: [0, 10, 10], normal: [0, 1, 0], band: 5 })!;
    const result = await splitShapesByColors([boxShape([band])], 0);
    if (result.parts === null) throw new Error(result.error);
    expect(result.parts.map((part) => part.color).sort()).toEqual([BLUE, RED].sort());
    const red = solidOf(result.parts.find((part) => part.color === RED)!);
    const blue = solidOf(result.parts.find((part) => part.color === BLUE)!);
    // The band is the whole slab between its two planes, with nothing of a pyramid above or below it.
    expect(red.volume()).toBeCloseTo(20 * 20 * 5, 0);
    const box = red.boundingBox();
    expect(box.max[1] - box.min[1]).toBeCloseTo(5, 2);
    expect(red.decompose().length).toBe(1);
    // The two halves are flat boxes of their own, 7.5 mm high each.
    const halves = blue.decompose();
    expect(halves.length).toBe(2);
    halves.forEach((half) => expect(half.volume()).toBeCloseTo(20 * 20 * 7.5, 0));
  });

  it("lets a later band paint over an earlier one, and an eraser band give the body its own colour back", { timeout: 120_000 }, async () => {
    const wide = normalizePaintStroke({ mode: "height", color: RED, size: [20, 20, 20], point: [0, 10, 10], normal: [0, 1, 0], band: 10 })!;
    const erased = normalizePaintStroke({ mode: "height", size: [20, 20, 20], point: [0, 10, 10], normal: [0, 1, 0], band: 2 })!;
    const result = await splitShapesByColors([boxShape([wide, erased])], 0);
    if (result.parts === null) throw new Error(result.error);
    const red = solidOf(result.parts.find((part) => part.color === RED)!);
    // Two rings of 4 mm each are left of the red band, with the erased 2 mm between them back in blue.
    expect(red.volume()).toBeCloseTo(20 * 20 * 8, 0);
    expect(red.decompose().length).toBe(2);
  });

  it("leaves a band to the level sets when a depth of its own is asked for", { timeout: 120_000 }, async () => {
    const band = normalizePaintStroke({ mode: "height", color: RED, size: [20, 20, 20], point: [0, 10, 10], normal: [0, 1, 0], band: 5 })!;
    const result = await splitShapesByColors([boxShape([band])], 2);
    if (result.parts === null) throw new Error(result.error);
    // Only 2 mm deep: a shell round the box, far less than the whole slab.
    expect(solidOf(result.parts.find((part) => part.color === RED)!).volume()).toBeLessThan(20 * 20 * 5 * 0.6);
  });
});

function sample(curves: HeadCurve[], steps = 40) {
  const points: Array<{ x: number; z: number }> = [];
  for (const curve of curves) for (let step = 0; step <= steps; step += 1) {
    const s = step / steps;
    const a = (1 - s) * (1 - s), b = 2 * (1 - s) * s, c = s * s;
    points.push({ x: a * curve.from.x + b * curve.control.x + c * curve.to.x, z: a * curve.from.z + b * curve.control.z + c * curve.to.z });
  }
  return points;
}

describe("the head's straight neck", () => {
  it("makes Neck width the narrowest width, rising straight up from the opening, without a corner anywhere", () => {
    for (const jaw of [0.3, 0.45, 0.72, 1]) for (const crown of [0.2, 0.45, 0.7]) for (const neck of [0.2, 0.62, 0.72, 0.9, 1]) for (const top of [0, 0.5]) {
      const section = headSection(150, 230, crown, jaw, neck, top, true);
      const label = `jaw ${jaw}, crown ${crown}, neck ${neck}, top ${top}`;
      const { curves } = section;
      for (let index = 0; index + 1 < curves.length; index += 1) {
        const into = { x: curves[index].to.x - curves[index].control.x, z: curves[index].to.z - curves[index].control.z };
        const out = { x: curves[index + 1].control.x - curves[index + 1].from.x, z: curves[index + 1].control.z - curves[index + 1].from.z };
        const angle = Math.acos(Math.min(1, Math.max(-1, (into.x * out.x + into.z * out.z) / (Math.hypot(into.x, into.z) * Math.hypot(out.x, out.z)))));
        expect(angle, `${label}, join ${index}`).toBeLessThan(1e-6);
      }
      // Below the brow nothing comes nearer the axis than the opening, or than the jaw when that is narrower, and the
      // side leaves the opening straight up.
      const lower = sample(curves.slice(0, -1));
      expect(Math.min(...lower.map((point) => point.x)), label).toBeGreaterThanOrEqual(Math.min(section.neckRadius, section.radius * jaw) - 1e-9);
      for (let index = 1; index < lower.length; index += 1) expect(lower[index].z, label).toBeGreaterThanOrEqual(lower[index - 1].z - 1e-9);
      expect(curves[0].control.x, label).toBeCloseTo(section.neckRadius, 9);
    }
  });

  it("does not jump when the neck gets as wide as the jaw, or wider", () => {
    // The radius at a height, read from finely sampled curves.
    const radiusAt = (points: Array<{ x: number; z: number }>, z: number) => {
      const index = Math.max(1, points.findIndex((point) => point.z >= z));
      const [low, high] = [points[index - 1], points[index]];
      return high.z - low.z < 1e-12 ? high.x : low.x + ((high.x - low.x) * (z - low.z)) / (high.z - low.z);
    };
    for (const jaw of [0.3, 0.72, 1]) for (const crown of [0.2, 0.45, 0.7]) {
      const [below, same, above] = [jaw - 1e-4, jaw, Math.min(1, jaw + 1e-4)].map((neck) => sample(headSection(160, 230, crown, jaw, neck, 0, true).curves, 400));
      for (let z = 1; z < 229; z += 1) {
        // Only the bend at the cheek differs, by about a millimetre (more with the narrowest jaw); the waist jumped by 9 mm before.
        expect(Math.abs(radiusAt(same, z) - radiusAt(below, z)), `jaw ${jaw}, crown ${crown}, z ${z}`).toBeLessThan(jaw === 0.3 ? 3 : 1.2);
        expect(Math.abs(radiusAt(above, z) - radiusAt(same, z)), `jaw ${jaw}, crown ${crown}, z ${z}`).toBeLessThan(0.05);
      }
    }
  });

  it("leaves a saved head's curve as it was: there the waist could narrow past the opening", () => {
    const saved = headSection(150, 230, 0.45, 0.72, 0.62, 0);
    expect(saved.curves.length).toBe(3);
    expect(Math.min(...sample(saved.curves.slice(0, 1)).map((point) => point.x))).toBeLessThan(saved.neckRadius - 1);
    const straight = headSection(150, 230, 0.45, 0.72, 0.62, 0, true);
    expect(straight.curves.length).toBe(4);
    // From the cheek up both are the same head.
    expect(straight.curves.slice(2)).toEqual(saved.curves.slice(1));
    // A saved head with a wide neck keeps its three curves too.
    expect(headSection(150, 230, 0.45, 0.72, 0.8, 0).curves.length).toBe(3);
  });

  it("is given to every new head, also one made from settings saved before it came", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "head")!;
    const head = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, { width: 150, depth: 190, height: 230 });
    expect(head.headNeckStraight).toBe(true);
    // Asked for with false, a new head gets the earlier curve.
    expect(makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, { width: 150, depth: 190, height: 230, headNeckStraight: false }).headNeckStraight).toBeUndefined();
    const box = makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "box")!, { x: 0, z: 0, elevation: 0 }, { width: 20, depth: 20, height: 20 });
    expect(box.headNeckStraight).toBeUndefined();
  });
});

describe("the texts from the video", () => {
  it("are there in English", () => {
    expect(t("status.splitColorsNoCuts")).toMatch(/connectors/);
    expect(t("prop.headNeckStraightHint")).toMatch(/narrowest/);
    expect(t("prop.flareTopRoundedHint")).toMatch(/45°/);
    expect(t("array.helpLayers")).toMatch(/Layers along Z/);
  });
});
