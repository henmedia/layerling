import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { createShapeObject, shapeGeometrySignature, tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import { cadModifierGridfinityForShape } from "@/lib/cadProfileExtrusion";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { meshForShape } from "@/lib/editorMeshCore";
import {
  GRIDFINITY_FOOT,
  GRIDFINITY_FOOT_HEIGHT,
  GRIDFINITY_LIP_HEIGHT,
  MAX_GRIDFINITY_BED_REACH,
  MAX_GRIDFINITY_LABEL_OUTSIDE_LENGTH,
  gridfinityFootprintPatch,
  gridfinityLabelOutsideLowFix,
  gridfinityLabelOutsideMaxLength,
  gridfinityLabelOutsideMaxWidth,
  gridfinityLabelOutsidePieces,
  gridfinityLabelOutsideSize,
  gridfinityLabelOutsideStates,
  gridfinityLabelWedgePatch,
  gridfinityLabelWedgeReach,
  gridfinityLabelledTriangles,
  gridfinityPlan,
  gridfinityShapePatch,
  gridfinitySwapLabels,
} from "@/lib/gridfinityGeometry";
import { gridfinityWallLabelsTooLow } from "@/lib/gridfinitySwapLabelShapes";
import { checkLayersOfSolid } from "@/lib/layerCheck";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { mcpGridfinityLabelWedgePatch, mcpGridfinityPaddingPatch } from "@/lib/mcpShapeSettings";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds, workplaneShapesEqual } from "@/lib/workplaneShapes";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A wall label's own length and width, and wall labels on trays (Discussion #2509). The numbers are worked out by hand.
 * A bin of 2 x 1 x 4 units with the lip is 83.5 x 41.5 mm, the wall's top at 28 mm: its front wall's straight part is
 * 83.5 / 2 - 3.75 = 38 mm either side of the middle, which leaves a label 2 x (38 - 1.2 - 0.4) = 72.8 mm long, and the
 * widest pocket label reaches from 2 mm over the top down to 1.2 mm over the feet, 28 + 2 - 4.75 - 1.2 = 24.05 mm. A 70 x
 * 22 mm label has its floor at 30 - 22 = 8 mm; at 3 units the widest is 17.05 mm, so it needs 4 units.
 * A tray of 120 x 80 x 30 mm without the rim stands on y = 0: a front pocket of 60 x 20 mm has its floor at 32 - 20 = 12 mm,
 * and a 45-degree wedge on the right with a 40 x 12 mm label has a slope of 12 + 1.5 + 2 x 0.4 = 14.3 mm, so it stands
 * 3.5 + 14.3 x cos 45 = 13.62 mm out (to 0.01 mm up), its top 0.4 mm under the tray's top at 29.6 mm and the slope's foot
 * 14.3 x sin 45 = 10.11 mm lower, at 19.49 mm; under the foot it stands straight down to the plate.
 */

type V = [number, number, number];
type Runtime = Awaited<ReturnType<typeof manifoldModule>>;
let runtime: Runtime;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const bin = (fields: Record<string, unknown> = {}) => ({ width: 83.5, depth: 41.5, height: 28 + GRIDFINITY_LIP_HEIGHT, gridfinityType: "bin" as const, gridfinityLip: true, ...fields });
const tray = (fields: Record<string, unknown> = {}) => ({ width: 120, depth: 80, height: 30, gridfinityType: "tray" as const, ...fields });
/** A tray or bin with these wall label settings, its box grown by the wedges' reach as the panel writes it. */
const labelled = (shape: ReturnType<typeof tray> | ReturnType<typeof bin>, change: Parameters<typeof gridfinityLabelWedgePatch>[1]) => {
  const patch = gridfinityLabelWedgePatch(shape, change);
  return { ...shape, ...patch.fields, width: patch.width, depth: patch.depth };
};
const traySet = () => labelled(tray(), { gridfinityLabelOutsideFront: "wall", gridfinityLabelOutsideRight: "wedge", gridfinityLabelOutsideWidthRight: 12 });
const trayLabels = (shape: ReturnType<typeof traySet>) => ({ ...shape, gridfinityLabelOutsideLengthFront: 60, gridfinityLabelOutsideWidthFront: 20, gridfinityLabelOutsideLengthRight: 40 });

/** A wedge's two points furthest out from the wall, the lower first: the slope's foot and what stands under it. */
function outermost(section: Array<[number, number]>) {
  const out = Math.max(...section.map(([u]) => u));
  return section.filter(([u]) => Math.abs(u - out) < 1e-9).sort((a, b) => a[1] - b[1]);
}

function solidOf(triangles: V[][]) {
  const vertProperties = new Float32Array(triangles.flat(2));
  const triVerts = new Uint32Array(triangles.flatMap((_, i) => [3 * i, 3 * i + 1, 3 * i + 2]));
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts, tolerance: 1e-4 });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

/** The layer check's findings that would need supports or leave a part in the air. */
function unprintable(shape: Record<string, unknown>) {
  const solid = solidOf(gridfinityLabelledTriangles(runtime, shape as never));
  expect(solid.status(), "a closed solid").toBe("NoError");
  const result = checkLayersOfSolid(runtime, solid as never, {});
  solid.delete();
  return result.findings.filter((finding) => finding.kind === "unsupported" || finding.kind === "floatsAbove");
}

describe("a wall label's own length and width", () => {
  it("keeps today's sizes until one is set: 30 x 17 mm in a pocket, 30 mm by the slope's 8.01 mm on a 45-degree wedge", () => {
    expect(gridfinityLabelOutsideSize(bin({ gridfinityLabelOutsideFront: "wall" }), "front")).toEqual({ length: 30, width: 17 });
    expect(gridfinityLabelOutsideSize(bin({ gridfinityLabelOutsideFront: "wedge" }), "front")).toEqual({ length: 30, width: 8.01 });
    expect(gridfinityLabelOutsidePieces(bin({ gridfinityLabelOutsideFront: "wall" }))?.pockets[0].label).toEqual({ length: 30, width: 17 });
  });

  it("builds a 70 x 22 mm pocket on a bin of 4 units, its floor 8 mm up, and lays out a label of that size", () => {
    const shape = bin({ gridfinityLabelOutsideFront: "wall", gridfinityLabelOutsideLengthFront: 70, gridfinityLabelOutsideWidthFront: 22 });
    const plan = gridfinityPlan(shape);
    expect(gridfinityLabelOutsideMaxLength(plan, "front")).toBeCloseTo(72.8, 6);
    expect(gridfinityLabelOutsideMaxWidth(shape, plan, "front")).toBeCloseTo(24.05, 6);
    const pocket = gridfinityLabelOutsidePieces(shape)?.pockets[0];
    expect(pocket?.label).toEqual({ length: 70, width: 22 });
    expect(pocket?.bottom).toBeCloseTo(8, 6);
    expect(gridfinitySwapLabels(shape).map(({ length, width }) => [length, width])).toEqual([[70, 22]]);
    // The stacking lip is cut away over the label's length, the slot's play at each end included.
    expect(pocket?.notch?.from).toBeCloseTo(28, 6);
    expect(pocket?.to).toBeCloseTo(35.4, 6);
    expect(unprintable(shape)).toEqual([]);
  });

  it("is kept to the wall's straight part, and says how high the bin must be or how narrow the label for a label too wide", () => {
    const long = bin({ gridfinityLabelOutsideFront: "wall", gridfinityLabelOutsideLengthFront: 200 });
    expect(gridfinityLabelOutsidePieces(long)?.pockets[0].label.length).toBeCloseTo(72.8, 6);
    const low = { ...bin({ gridfinityLabelOutsideFront: "wall", gridfinityLabelOutsideWidthFront: 22 }), ...gridfinityShapePatch(bin(), { y: 3 }) };
    const plan = gridfinityPlan(low);
    expect(gridfinityLabelOutsideStates(low, plan).front).toBe("low");
    expect(gridfinityLabelOutsideLowFix(low, plan, "front")).toEqual({ need: 4, width: 17.05 });
    // A wedge with a wider label needs a taller bin too: 25 mm at 45 degrees is a slope of 27.3 mm, its underside meeting
    // the wall 27.3 sin 45 + (27.3 cos 45 + 3.5) / tan 40 = 46.48 mm under its top, which on 7 units is at 49 + 4 = 53 mm.
    const wedge = { ...low, gridfinityLabelOutsideFront: "wedge" as const, gridfinityLabelOutsideWidthFront: 25 };
    expect(gridfinityLabelOutsideStates(wedge).front).toBe("low");
    expect(gridfinityLabelOutsideLowFix(wedge, gridfinityPlan(wedge), "front")?.need).toBe(7);
    expect(gridfinityLabelOutsideStates({ ...wedge, ...gridfinityShapePatch(wedge, { y: 7 }) }).front).toBe("built");
    expect(gridfinityLabelOutsideStates({ ...wedge, ...gridfinityShapePatch(wedge, { y: 6 }) }).front).toBe("low");
  });

  it("builds a label as wide as the wall takes, and is too low for one 0.01 mm wider, as a pocket and as a wedge", () => {
    // The widest pocket on 4 units is 24.05 mm (above). The 45-degree wedge's top is 28 + 4.4 - 0.4 = 32 mm and its
    // underside meets the wall s sin 45 + (s cos 45 + 3.5) / tan 40 under it for a slope s, no lower than the feet's 4.75 mm:
    // s = (32 - 4.75 - 3.5 / tan 40) / (sin 45 + cos 45 / tan 40) = 14.89 mm, a label of 14.89 - 2.3 = 12.59 mm.
    for (const [kind, most] of [["wall", 24.05], ["wedge", 12.59]] as const) {
      const shape = labelled(bin(), { gridfinityLabelOutsideFront: kind });
      expect(gridfinityLabelOutsideMaxWidth(shape, gridfinityPlan(shape), "front"), kind).toBeCloseTo(most, 6);
      expect(gridfinityLabelOutsideStates(labelled(shape, { gridfinityLabelOutsideWidthFront: most })).front, kind).toBe("built");
      expect(gridfinityLabelOutsideStates(labelled(shape, { gridfinityLabelOutsideWidthFront: most + 0.01 })).front, kind).toBe("low");
    }
  });

  it("takes a width set to the default as no width of its own: a 3-unit bin with a lip chamfer over 0.1 mm has no wedge", () => {
    const low = { ...bin(), ...gridfinityShapePatch(bin(), { y: 3 }), gridfinityLipChamfer: 0.5 };
    for (const width of [undefined, 8.01]) {
      const shape = { ...low, gridfinityLabelOutsideFront: "wedge" as const, gridfinityLabelOutsideWidthFront: width };
      const plan = gridfinityPlan(shape);
      expect(gridfinityLabelOutsideStates(shape, plan).front, `width ${width}`).toBe("low");
      // Its note says the chamfer is the cause, not a height or a narrower label.
      expect(gridfinityLabelOutsideLowFix(shape, plan, "front"), `width ${width}`).toBeNull();
      expect(gridfinityLabelWedgeReach(shape).front, `width ${width}`).toBeCloseTo(10.8, 6);
    }
  });

  it("makes a wedge's slope longer with a wider label, so the box grows by the reach on that side", () => {
    const plain = labelled(bin(), { gridfinityLabelOutsideFront: "wedge" });
    const wide = labelled(plain, { gridfinityLabelOutsideWidthFront: 12 });
    // 3.5 + 10.31 cos 45 = 10.80, and 3.5 + 14.3 cos 45 = 13.62.
    expect(gridfinityLabelWedgeReach(plain).front).toBeCloseTo(10.8, 6);
    expect(gridfinityLabelWedgeReach(wide).front).toBeCloseTo(13.62, 6);
    expect(wide.depth).toBeCloseTo(41.5 + 13.62, 6);
    expect(gridfinityLabelOutsidePieces(wide)?.labelWedges[0].label).toEqual({ length: 30, width: 12 });
    expect(unprintable(wide)).toEqual([]);
  });

  it("is the same label for a pocket and a wedge on one wall: switching keeps its length and width", () => {
    const pocket = bin({ gridfinityLabelOutsideFront: "wall", gridfinityLabelOutsideLengthFront: 50, gridfinityLabelOutsideWidthFront: 12 });
    const wedge = labelled(pocket, { gridfinityLabelOutsideFront: "wedge" });
    expect(gridfinityLabelOutsidePieces(pocket)?.pockets[0].label).toEqual({ length: 50, width: 12 });
    expect(gridfinityLabelOutsidePieces(wedge)?.labelWedges[0].label).toEqual({ length: 50, width: 12 });
  });

  it("carries every wall's length and width to every place that builds or keeps the bin", async () => {
    const walls = ["Back", "Front", "Left", "Right"] as const;
    // A bin of 2 x 2 x 4 units with a pocket on each wall, each label its own size.
    const kept = Object.fromEntries(walls.flatMap((wall, index) => [[`gridfinityLabelOutsideLength${wall}`, 50 + 2 * index], [`gridfinityLabelOutsideWidth${wall}`, 12 + index]]));
    const pockets = Object.fromEntries(walls.map((wall) => [`gridfinityLabelOutside${wall}`, "wall"]));
    const shape = canonicalizeShape({ id: "g", name: "bin", kind: "gridfinity", x: 0, z: 0, elevation: 0, rotation: 0, color: "#4f7fa8", ...bin({ depth: 83.5 }), ...pockets, ...kept } as unknown as WorkplaneShape);
    const view = (s: WorkplaneShape) => {
      const values: number[] = [];
      createShapeObject(s, false, undefined, false).traverse((child) => {
        if (child instanceof THREE.Mesh) values.push(...child.geometry.getAttribute("position").array);
      });
      return values;
    };
    const mesh = meshForShape(shape).vertices;
    const shown = view(shape);
    for (const key of Object.keys(kept)) {
      const changed = { ...shape, [key]: (kept[key] as number) + 2 };
      expect(meshForShape(changed).vertices, key).not.toEqual(mesh);
      expect(view(changed), key).not.toEqual(shown);
      expect(shapeGeometrySignature(changed), key).not.toBe(shapeGeometrySignature(shape));
      expect(tapeShapeTopologyKey(changed), key).not.toBe(tapeShapeTopologyKey(shape));
      expect(workplaneShapesEqual(shape, changed), key).toBe(false);
    }
    expect(cadModifierGridfinityForShape(shape)).toMatchObject(kept);
    expect(sceneShape(shape)).toMatchObject(kept);
    expect(mcpShapeSummary(shape)).toMatchObject({ settings: kept });
    expect(normalizeShapeCustomizations({ gridfinity: kept }, {})).toMatchObject({ gridfinity: kept });
    for (const key of Object.keys(kept)) expect((normalizeShapeCustomizations({ gridfinity: { [key]: "yes" } }, {}).gridfinity as Record<string, unknown> | undefined)?.[key], key).toBeUndefined();
    expect(shapeDefaultsFromShape(shape)).toMatchObject(kept);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { ...pockets, ...kept })).toMatchObject(kept);
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "sizes", projectName: "Sizes", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    expect((await importLylProject(await save([shape]))).shapes[0]).toMatchObject(kept);
    // A file that gives a size as anything but a number is refused.
    for (const key of Object.keys(kept)) {
      const files = unzipSync(await save([shape]));
      const project = JSON.parse(strFromU8(files["project.json"])) as { states: Array<{ nodes: Array<{ definition: Record<string, unknown> }> }> };
      project.states[0].nodes[0].definition[key] = "50";
      files["project.json"] = strToU8(JSON.stringify(project));
      await expect(importLylProject(zipSync(files)), key).rejects.toThrow(`${key} must be a finite number`);
    }
  });

  it("sizes a new bin's or tray's box from saved defaults with the wedge's own width", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    const wedge = { gridfinityLabelOutsideRight: "wedge", gridfinityLabelOutsideWidthRight: 12 } as const;
    // A new tray's body keeps the default 80 mm, the box 13.62 mm wider for the 12 mm label's wedge.
    const newTray = makeShapeFromAsset(asset, { x: 0, z: 0 }, { gridfinityType: "tray", ...wedge });
    expect(newTray.width).toBeCloseTo(80 + 13.62, 6);
    expect(gridfinityPlan(newTray).size.width).toBeCloseTo(80, 6);
    // A new bin's box is what canonicalizeShape keeps, so its feet do not move.
    const newBin = makeShapeFromAsset(asset, { x: 0, z: 0 }, wedge);
    const plain = makeShapeFromAsset(asset, { x: 0, z: 0 }, {});
    expect(newBin.width).toBeCloseTo(plain.width + 13.62, 6);
    expect(canonicalizeShape(newBin).width).toBeCloseTo(newBin.width, 6);
  });

  it("is held to as long a label as the largest bed takes, as the geometry has it", () => {
    expect(MAX_GRIDFINITY_LABEL_OUTSIDE_LENGTH).toBe(MAX_GRIDFINITY_BED_REACH);
  });

  it("goes as it was set into canonicalizeShape, to 0.01 mm within its limits", () => {
    const shape = canonicalizeShape({ id: "b", name: "b", kind: "gridfinity", x: 0, z: 0, elevation: 0, rotation: 0, color: "#888888", size: 84, ...bin(), gridfinityLabelOutsideLengthFront: 3, gridfinityLabelOutsideWidthFront: 12.3456, gridfinityLabelOutsideWidthBack: 99 } as unknown as WorkplaneShape);
    expect([shape.gridfinityLabelOutsideLengthFront, shape.gridfinityLabelOutsideWidthFront, shape.gridfinityLabelOutsideWidthBack]).toEqual([10, 12.35, 60]);
  });
});

describe("wall labels on a tray", () => {
  it("builds a 60 x 20 mm front pocket and a 40 x 12 mm right wedge on a tray 30 mm high, the body keeping its 120 x 80 mm", () => {
    const shape = trayLabels(traySet());
    expect(shape.width).toBeCloseTo(133.62, 6);
    expect(shape.depth).toBe(80);
    const plan = gridfinityPlan(shape);
    expect(plan.size.width).toBeCloseTo(120, 6);
    expect(gridfinityLabelOutsideStates(shape, plan)).toEqual({ back: "off", front: "built", left: "off", right: "built" });
    const pieces = gridfinityLabelOutsidePieces(shape);
    expect(pieces?.pockets[0].bottom).toBeCloseTo(12, 6);
    expect(pieces?.labelWedges[0].label).toEqual({ length: 40, width: 12 });
    // The wedge stands on the plate, straight down from the slope's foot at 19.49 mm, 60 + 13.62 out from the middle.
    const [plate, foot] = outermost(pieces?.labelWedges[0].section ?? []);
    expect(foot[0]).toBeCloseTo(60 + 3.5 + 14.3 * Math.SQRT1_2, 6);
    expect(foot[1]).toBeCloseTo(29.6 - 14.3 * Math.SQRT1_2, 6);
    expect(plate[1]).toBe(0);
    // In the display mesh too: the wedge is not moved down with the pieces joined inside the tray, under its underside.
    expect(gridfinityLabelledTriangles(runtime, shape as never).flat().reduce((low, [, y]) => Math.min(low, y), Infinity)).toBe(0);
    // Add labels lays out the two labels at their sizes, the front's first.
    expect(gridfinitySwapLabels(shape).map(({ length, width }) => [length, width])).toEqual([[60, 20], [40, 12]]);
    expect(unprintable(shape)).toEqual([]);
  });

  it("without the rim takes a wedge's label as wide as the slope's foot 1.2 mm over the plate leaves room for", () => {
    // The 45-degree wedge's top at 29.6 mm leaves a slope of (29.6 - 1.2) / sin 45 = 40.16 mm, a label of 40.16 - 2.3 =
    // 37.86 mm. One of 37.87 mm puts the foot at 1.2 + 40.17 sin 45 = 29.6045 mm, 0.0045 mm too high: 30.1 mm fits it.
    const shape = labelled(tray(), { gridfinityLabelOutsideRight: "wedge" });
    expect(gridfinityLabelOutsideMaxWidth(shape, gridfinityPlan(shape), "right")).toBeCloseTo(37.86, 6);
    expect(gridfinityLabelOutsideStates(labelled(shape, { gridfinityLabelOutsideWidthRight: 37.86 })).right).toBe("built");
    const wide = labelled(shape, { gridfinityLabelOutsideWidthRight: 37.87 });
    const plan = gridfinityPlan(wide);
    expect(gridfinityLabelOutsideStates(wide, plan).right).toBe("low");
    expect(gridfinityLabelOutsideLowFix(wide, plan, "right")).toEqual({ need: 30.1, width: 37.86 });
    expect(gridfinityLabelOutsideStates({ ...wide, height: 30.1 }).right).toBe("built");
  });

  it("with the rim stands its wedge straight down until the 40-degree underside meets the wall at the rim foot's top", () => {
    // 40 mm high: the wedge's top at 40 - 0.4 = 39.6 mm, and the slope's 26.33 mm down to the wall leaves 8.52 mm over the
    // rim foot's top, which the wedge stands down through; at 30 mm it would not fit.
    const shape = labelled(tray({ height: 40, gridfinityTrayRim: true }), { gridfinityLabelOutsideRight: "wedge", gridfinityLabelOutsideWidthRight: 12 });
    expect(gridfinityLabelOutsideStates({ ...shape, height: 30 }).right).toBe("low");
    const section = gridfinityLabelOutsidePieces(shape)?.labelWedges[0].section ?? [];
    const [under, foot] = outermost(section);
    expect(foot[1]).toBeGreaterThan(under[1]);
    expect(section).toContainEqual([60, GRIDFINITY_FOOT_HEIGHT]);
    expect((under[1] - GRIDFINITY_FOOT_HEIGHT) / (under[0] - 60)).toBeCloseTo(1 / Math.tan((40 * Math.PI) / 180), 6);
    // Nothing of it comes under the rim foot's top, where the tray stands in the lip of the one under it.
    expect(gridfinityLabelledTriangles(runtime, shape).flat().every(([x, y]) => x < 60.01 || y >= GRIDFINITY_FOOT_HEIGHT - 1e-3)).toBe(true);
    expect(unprintable(shape)).toEqual([]);
  });

  it("keeps a pocket's thickened wall inside the hollow foot of a tray with the rim, so nothing stands out under the foot's top", () => {
    // 25.4 mm high, the wall's top at 21 mm: the 17 mm label's floor is at 6 mm, and the wall thickened to 2.6 mm behind
    // it would come back to the wall at 40 degrees 2.88 mm up, 1.22 mm outside the foot. It stands full depth down to where
    // the foot's inside meets it instead, 4.75 + 0.95 (sqrt 2 - 1) - (2.6 - 0.95) = 3.49 mm up with the 0.95 mm wall.
    const footInset = (y: number) => {
      const step = GRIDFINITY_FOOT.findIndex(([, top]) => top >= y);
      const [[inset0, y0], [inset1, y1]] = [GRIDFINITY_FOOT[Math.max(step - 1, 0)], GRIDFINITY_FOOT[step]];
      return y1 === y0 ? inset1 : inset0 + ((inset1 - inset0) * (y - y0)) / (y1 - y0);
    };
    const cases: Array<[number, number | undefined, number | undefined]> = [[25.4, undefined, undefined], [25.4, 8, undefined], [25.4, undefined, 1.4], [17, 8, 0.8], [22, 12, undefined], [30, 20, undefined]];
    for (const [height, width, wall] of cases) {
      const shape = tray({ height, gridfinityTrayRim: true, gridfinityLabelOutsideBack: "wall", gridfinityLabelOutsideWidthBack: width, gridfinityWallThickness: wall });
      const context = `${height} mm, label ${width ?? 17} mm, wall ${wall ?? 0.95} mm`;
      expect(gridfinityLabelOutsideStates(shape).back, context).toBe("built");
      // Under the foot's top every point lies inside the foot's outline, its sides set in by the foot's steps.
      const out = gridfinityLabelledTriangles(runtime, shape).flat().filter(([, y]) => y < GRIDFINITY_FOOT_HEIGHT - 1e-3).map(([x, y, z]) => Math.max(Math.abs(x) - 60, Math.abs(z) - 40) + footInset(y));
      expect(Math.max(...out), context).toBeLessThan(0.01);
      expect(unprintable(shape), context).toEqual([]);
    }
    expect(gridfinityLabelOutsidePieces(tray({ height: 25.4, gridfinityTrayRim: true, gridfinityLabelOutsideBack: "wall" }))?.pockets[0].pad?.section.map(([, y]) => y)).toContainEqual(expect.closeTo(4.75 + 0.95 * (Math.SQRT2 - 1) - (2.6 - 0.95), 6));
  });

  it("says how tall a tray too low for its label has to be, or how narrow the label must be", () => {
    const low = tray({ height: 10, gridfinityLabelOutsideFront: "wall" });
    const plan = gridfinityPlan(low);
    expect(gridfinityLabelOutsideStates(low, plan).front).toBe("low");
    // The 17 mm label needs its wall's top at 1.2 + 17 - 2 = 16.2 mm; 10 + 2 - 1.2 = 10.8 mm fits.
    expect(gridfinityLabelOutsideLowFix(low, plan, "front")).toEqual({ need: 16.2, width: 10.8 });
    expect(gridfinityLabelOutsideStates({ ...low, height: 16.2 }).front).toBe("built");
    // On a tray 3 mm high not even the narrowest label fits: only the height is offered.
    const flat = tray({ height: 3, gridfinityLabelOutsideFront: "wall" });
    expect(gridfinityLabelOutsideLowFix(flat, gridfinityPlan(flat), "front")?.width).toBeNull();
  });

  it("is created with its wedge in one go, as the MCP's create_shape does: the size given is the box, the wedge in it", () => {
    const shape = canonicalizeShape({ id: "t", name: "t", kind: "gridfinity", x: 0, z: 0, elevation: 0, rotation: 0, color: "#888888", size: 120, ...tray({ gridfinityLabelOutsideRight: "wedge", gridfinityLabelOutsideWidthRight: 12 }) } as unknown as WorkplaneShape);
    expect(shape.width).toBe(120);
    expect(gridfinityPlan(shape).size.width).toBeCloseTo(120 - 13.62, 6);
    expect(gridfinityLabelOutsideStates(shape).right).toBe("built");
  });

  it("keeps the body within its limits when the box is set smaller than the wedges' reach", () => {
    const shape = { ...traySet(), width: 15 };
    expect(gridfinityFootprintPatch(shape).width).toBeCloseTo(10 + 13.62, 6);
  });

  it("is given through the MCP as the panel gives it: the box grows by the wedge's reach and the body stays put", () => {
    const target = { ...tray(), id: "t", name: "t", kind: "gridfinity", x: 0, z: 0, rotation: 0, size: 120 } as unknown as WorkplaneShape;
    const patch = mcpGridfinityLabelWedgePatch(target, {}, { gridfinityLabelOutsideRight: "wedge", gridfinityLabelOutsideWidthRight: 12 });
    expect(patch.width).toBeCloseTo(133.62, 6);
    expect(patch.x).toBeCloseTo(13.62 / 2, 6);
    expect(patch.gridfinityLabelOutsideRight).toBe("wedge");
  });

  it("takes a wider label through the MCP as the editor hands it over, the new width already in the update, on a bin and a tray", () => {
    // The 45-degree wedge's default 8.01 mm label stands 10.8 mm out, a 12 mm one 13.62 mm: the box grows by 2.82 mm and
    // the part moves by half that, so the bin's feet and the tray's body stay where they are.
    for (const shape of [bin(), tray()]) {
      const box = labelled(shape, { gridfinityLabelOutsideRight: "wedge" });
      const target = { ...box, id: "t", name: "t", kind: "gridfinity", x: 0, z: 0, rotation: 0, size: box.width } as unknown as WorkplaneShape;
      const params = { gridfinityLabelOutsideWidthRight: 12 };
      const patch = mcpGridfinityLabelWedgePatch(target, { ...params }, params);
      expect(patch.width, shape.gridfinityType).toBeCloseTo(box.width + 2.82, 6);
      expect(patch.x, shape.gridfinityType).toBeCloseTo(1.41, 6);
    }
  });

  it("is given its wedge and the label's width with a baseplate made a bin or a tray through the MCP", () => {
    // A 2 x 1 plate of 84 x 42 mm made a bin is 83.5 mm across its units, its box 13.62 mm wider for the 12 mm label's
    // wedge; made a tray it keeps the 84 mm box as the whole tray's, its body 84 - 13.62 = 70.38 mm.
    const plate = { id: "p", name: "p", kind: "gridfinity", x: 0, z: 0, rotation: 0, width: 84, depth: 42, height: 7, size: 84, gridfinityType: "baseplate" } as unknown as WorkplaneShape;
    for (const [type, width, body] of [["bin", 83.5 + 13.62, 83.5], ["tray", 84, 84 - 13.62]] as const) {
      const params = { gridfinityType: type, gridfinityLabelOutsideRight: "wedge" as const, gridfinityLabelOutsideWidthRight: 12 };
      // As the editor runs an update: the settings in the patch first, then the padding's box and the wedge's.
      const patch: Partial<WorkplaneShape> = { ...params };
      Object.assign(patch, mcpGridfinityPaddingPatch(plate, patch, params));
      Object.assign(patch, mcpGridfinityLabelWedgePatch(plate, patch, params));
      const shape = { ...plate, ...patch };
      expect(shape.width, type).toBeCloseTo(width, 6);
      expect(gridfinityPlan(shape).size.width, type).toBeCloseTo(body, 6);
    }
  });
});

describe("labels laid out for a wall label", () => {
  it("say so when the bin or tray is made too low for the label they were laid out for", () => {
    const was = bin({ gridfinityLabelOutsideFront: "wall", gridfinityLabelOutsideWidthFront: 22 }) as unknown as WorkplaneShape;
    const lower = { ...was, ...gridfinityShapePatch(was, { y: 3 }) } as WorkplaneShape;
    expect(gridfinityWallLabelsTooLow(was, lower)).toBe(true);
    expect(gridfinityWallLabelsTooLow(was, was)).toBe(false);
    const trayWas = tray({ gridfinityLabelOutsideFront: "wall" }) as unknown as WorkplaneShape;
    expect(gridfinityWallLabelsTooLow(trayWas, { ...trayWas, height: 12 })).toBe(true);
  });
});

describe("wall label review regressions (PR #3184)", () => {
  it("passes gridfinityLabelOutsideWidth* to gridfinityPlan in cadModifierGridfinityForShape", () => {
    const base = tray({ height: 40 });
    const wide = labelled(base, { gridfinityLabelOutsideFront: "wedge", gridfinityLabelOutsideWidthFront: 20 });
    const shape = { ...wide, id: "t-cad", name: "tray", kind: "gridfinity", x: 0, z: 0, rotation: 0, size: wide.width, color: "#888888" } as unknown as WorkplaneShape;
    const plan = gridfinityPlan(shape);
    const part = cadModifierGridfinityForShape(shape);
    expect(part).not.toBeNull();
    expect(part!.depth).toBeCloseTo(plan.box.depth, 6);
    expect(part!.width).toBeCloseTo(plan.box.width, 6);
  });

  it("keeps a tray's body size when switched to a baseplate and back to a tray with a wedge", () => {
    const start = labelled(tray({ width: 84, depth: 84, height: 35 }), { gridfinityLabelOutsideFront: "wedge" });
    const asPlate = { ...start, ...gridfinityShapePatch(start, { type: "baseplate" }) };
    expect(asPlate.width).toBeCloseTo(84, 6);
    expect(asPlate.depth).toBeCloseTo(84, 6);
    const backToTray = { ...asPlate, ...gridfinityShapePatch(asPlate, { type: "tray" }) };
    expect(gridfinityPlan(backToTray).size.width).toBeCloseTo(84, 6);
    expect(gridfinityPlan(backToTray).size.depth).toBeCloseTo(84, 6);
  });

  it("survives duplicating, scaling, and .lyl save/open round-trip on a tray with wedge and pocket", async () => {
    const shape = {
      ...labelled(tray({ height: 35 }), {
        gridfinityLabelOutsideFront: "wedge",
        gridfinityLabelOutsideLengthFront: 60,
        gridfinityLabelOutsideWidthFront: 14,
        gridfinityLabelOutsideBack: "wall",
        gridfinityLabelOutsideLengthBack: 50,
        gridfinityLabelOutsideWidthBack: 16,
      }),
      id: "tray-1",
      name: "Tray",
      kind: "gridfinity",
      x: 10,
      z: -5,
      rotation: 0,
      size: 120,
      color: "#3b82f6",
    } as unknown as WorkplaneShape;
    const cloned = cloneWorkplaneShapesWithFreshIds([shape], () => "tray-2")[0];
    expect(cloned.gridfinityLabelOutsideLengthFront).toBe(60);
    expect(cloned.gridfinityLabelOutsideWidthFront).toBe(14);
    expect(cloned.gridfinityLabelOutsideLengthBack).toBe(50);
    expect(cloned.gridfinityLabelOutsideWidthBack).toBe(16);

    const scaledResult = scaleShapesByPercent([shape], 125, "together", () => 504);
    expect(scaledResult.ok).toBe(true);
    if (scaledResult.ok) {
      const scaled = { ...shape, ...scaledResult.patches[0].patch };
      expect(scaled.width).toBeCloseTo(shape.width * 1.25, 2);
      expect(scaled.depth).toBeCloseTo((shape.depth ?? shape.width) * 1.25, 2);
    }

    const saved = await exportLylProject({
      projectId: "tray-test",
      projectName: "Tray",
      createdAt: 1,
      modifiedAt: 2,
      shapes: [shape],
      history: [editorHistoryEntry([shape], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const reopened = (await importLylProject(saved)).shapes[0];
    expect(reopened.gridfinityLabelOutsideFront).toBe("wedge");
    expect(reopened.gridfinityLabelOutsideLengthFront).toBe(60);
    expect(reopened.gridfinityLabelOutsideWidthFront).toBe(14);
    expect(reopened.gridfinityLabelOutsideBack).toBe("wall");
    expect(reopened.gridfinityLabelOutsideLengthBack).toBe(50);
    expect(reopened.gridfinityLabelOutsideWidthBack).toBe(16);
    expect(reopened.depth).toBeCloseTo(shape.depth ?? shape.width, 4);
  });
});
