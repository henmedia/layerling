import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { settingKinds } from "../../scripts/layerling-mcp-shape-settings.mjs";
import { shapeMeshFootprint } from "@/components/SketchWorkspace";
import { cadModifierEnclosureForShape, cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { createEggGeometry } from "@/lib/eggGeometry";
import { eggInset, eggRoundRadius } from "@/lib/eggCrack";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { EGG_CEILING_ANGLE, EGG_PARTS, EGG_SPACING, eggBrokenCeilings, eggFootprint, eggLowerHollow, eggPartsPatch, eggPlainWall, eggPlan, eggSides, eggUpperHollow, type EggFields, type EggParts } from "@/lib/eggPlan";
import { guideHref, guideSectionForShape } from "@/lib/guideLinks";
import { setLanguage } from "@/lib/i18n";
import { mcpPulleySizePatch } from "@/lib/mcpShapeSettings";
import { MESSAGES_DE } from "@/lib/messages.de";
import { horizontalPlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { fromPrinterPlay, withPrinterPlay } from "@/lib/printerPlay";
import { pulleySizedPatch } from "@/lib/pulleyGeometry";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset, shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { localizedError } from "@/lib/userErrors";
import { normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import { canonicalizeShape, keepsRoundFootprint } from "@/lib/workplaneShapes";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { resizeAnchorPointForFrame, resizeShapeAlongFrameNormal, resizeShapeFromFrameHandle, resizeSignsForHandle, type TransformDragState } from "@/components/workplane/viewportResize";
import type { ShapeCustomization, WorkplaneShape } from "@/types/layerling";

/** The egg (Discussion #3018): its settings, its box, and what keeps both together when it is resized, saved or set from outside. */
function egg(patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({ ...makeShapeFromAsset(shapeDefaultsAsset("egg")!, { x: 0, z: 0, elevation: 0 }), id: "egg", ...patch } as WorkplaneShape);
}
const halves = (parts: EggParts, patch: Partial<WorkplaneShape> = {}) => egg({ eggParts: parts, ...patch });
const box = (shape: WorkplaneShape) => [shape.width, shape.depth, shape.height];

describe("the egg's question mark", () => {
  it("leads to the egg's own section of the guide in every form", () => {
    for (const parts of EGG_PARTS) expect(guideSectionForShape(egg({ eggParts: parts })), parts).toBe("egg");
    expect(guideHref("en", undefined, "egg")).toBe("/guide/shapes.html#egg");
    expect(guideHref("de", undefined, "egg")).toBe("/guide/de/shapes.html#ei");
  });
});

describe("the egg's box", () => {
  it("is the egg itself in one piece, and both halves side by side otherwise", () => {
    expect(box(egg())).toEqual([45, 45, 60]);
    const two = halves("screw");
    expect(two.width).toBe(2 * 45 + EGG_SPACING);
    expect(two.depth).toBe(45);
    expect(two.height).toBeLessThan(60);
  });

  it("keeps the closed egg's size when it changes between one piece and halves", () => {
    for (const parts of EGG_PARTS) {
      const back = canonicalizeShape({ ...halves(parts), eggParts: "whole" });
      expect(box(back)).toEqual([45, 45, 60]);
    }
  });

  it.each(EGG_PARTS)("%s: the mesh fills it exactly", (parts) => {
    for (const patch of [{}, { eggBase: 0.4, eggHole: 3 }, { eggWidest: 0.6 }, { eggWidth: 120, eggHeight: 90 }]) {
      const shape = halves(parts, patch);
      const size = createEggGeometry(shape).boundingBox!.getSize(new THREE.Vector3());
      expect(size.x).toBeCloseTo(shape.width!, 1);
      expect(size.z).toBeCloseTo(shape.depth!, 1);
      expect(size.y).toBeCloseTo(shape.height, 3);
    }
  });

  it("is never smaller than its joint needs", () => {
    expect(eggPlan(halves("screw", { eggWidth: 3, eggHeight: 3 }))).toMatchObject({ eggWidth: 20, eggHeight: 30 });
    expect(box(egg({ eggWidth: 3, eggHeight: 4 }))).toEqual([3, 3, 4]);
  });
});

/** Pulls one handle by hand, as the view does; on a workplane a body lying on its side has upright handles. */
function pull(shape: WorkplaneShape, handleKey: string, by: THREE.Vector3, workplane?: PlacementWorkplane) {
  const frame = selectionFrameForShapes([shape], [shape.id], workplane)!;
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center.clone().add(new THREE.Vector3((signs.x * frame.width) / 2, 0, (signs.z * frame.depth) / 2));
  const transform = {
    startShape: shape,
    items: [{ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() }],
    selectionFrame: frame, scaleStartPoint: start, scaleSigns: signs, scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  return canonicalizeShape({ ...shape, ...resizeShapeFromFrameHandle(transform, start.clone().add(by), handleKey, false, false, 0, 1000) } as WorkplaneShape);
}

describe("resizing the egg", () => {
  it.each(EGG_PARTS.flatMap((parts) => (["right", "left", "near", "far", "right-near", "left-far"] as const).map((key) => [parts, key] as const)))("%s: the side opposite the handle %s stays put", (parts, key) => {
    const shape = halves(parts, { x: 7, z: -4 });
    const signs = resizeSignsForHandle(key);
    // Outwards by 10, and inwards far past what the halves need.
    for (const by of [10, -30]) {
      const next = pull(shape, key, new THREE.Vector3(signs.x * by, 0, signs.z * by));
      expect(eggFootprint(next)).toEqual({ width: next.width, depth: next.depth, height: next.height });
      expect(next.height).toBeCloseTo(shape.height, 6);
      if (by > 0) expect(next.width!).toBeGreaterThan(shape.width!);
      else expect(next.width!).toBeLessThan(shape.width!);
      if (signs.x) expect(next.x - (signs.x * next.width!) / 2).toBeCloseTo(shape.x - (signs.x * shape.width!) / 2, 3);
      if (signs.z) expect(next.z - (signs.z * next.depth!) / 2).toBeCloseTo(shape.z - (signs.z * shape.depth!) / 2, 3);
      expect(next.elevation ?? 0).toBeCloseTo(0, 6);
    }
  });

  it.each(EGG_PARTS)("%s: lying on its side it is pulled along its own axes and keeps its other end", (parts) => {
    const shape = halves(parts, { rotationX: 90 });
    const frame = selectionFrameForShapes([shape], [shape.id])!;
    for (const by of [15, -4]) {
      const next = pull(shape, "near", frame.zAxis.clone().multiplyScalar(by));
      const after = selectionFrameForShapes([next], [next.id])!;
      const far = (f: typeof frame) => f.center.clone().sub(f.zAxis.clone().multiplyScalar(f.depth / 2));
      expect(far(after).distanceTo(far(frame))).toBeLessThan(0.01);
      expect(after.depth).toBeCloseTo(frame.depth + by, 2);
    }
  });

  it.each(EGG_PARTS)("%s: a box asked for comes back as the egg's own size, and that box is met", (parts) => {
    const shape = halves(parts);
    const wider = canonicalizeShape({ ...shape, ...pulleySizedPatch(shape, { width: shape.width! * 1.5 }) });
    expect(wider.width).toBeCloseTo(shape.width! * 1.5, 4);
    expect(wider.eggHeight).toBeCloseTo(60, 4);
    const deeper = canonicalizeShape({ ...shape, ...pulleySizedPatch(shape, { depth: 70 }) });
    expect(deeper.eggWidth).toBeCloseTo(70, 4);
    const taller = canonicalizeShape({ ...shape, ...pulleySizedPatch(shape, { height: shape.height * 2 }) });
    expect(taller.height).toBeCloseTo(shape.height * 2, 4);
    expect(taller.eggWidth).toBeCloseTo(45, 4);
  });

  it.each(EGG_PARTS)("%s: pulled up by its top handle it stays on the plate", (parts) => {
    const shape = halves(parts);
    const frame = selectionFrameForShapes([shape], [shape.id])!;
    const next = canonicalizeShape({ ...shape, ...resizeShapeAlongFrameNormal(shape, frame, shape.height + 20, false) });
    expect(next.height).toBeCloseTo(shape.height + 20, 3);
    expect(next.elevation ?? 0).toBeCloseTo(0, 3);
    // Below what the halves need it stops, still on the plate.
    const small = canonicalizeShape({ ...shape, ...resizeShapeAlongFrameNormal(shape, frame, 2, false) });
    expect(small.elevation ?? 0).toBeCloseTo(0, 3);
    expect(small.height).toBeCloseTo(eggFootprint(small).height, 6);
  });

  it.each(EGG_PARTS.flatMap((parts) => (["right", "far", "near"] as const).map((key) => [parts, key] as const)))("%s: lying on the plate, the handle %s keeps the other end", (parts, key) => {
    const plate = horizontalPlacementWorkplane();
    const shape = halves(parts, { rotationX: 90, elevation: 0 });
    const signs = resizeSignsForHandle(key);
    const frame = selectionFrameForShapes([shape], [shape.id], plate)!;
    const next = pull(shape, key, new THREE.Vector3(signs.x * 12, 0, signs.z * 12), plate);
    const after = selectionFrameForShapes([next], [next.id], plate)!;
    const end = (f: typeof frame) => (signs.x ? f.center.x - (signs.x * f.width) / 2 : f.center.z - (signs.z * f.depth) / 2);
    expect(signs.x ? after.width : after.depth).toBeCloseTo((signs.x ? frame.width : frame.depth) + 12, 2);
    expect(end(after)).toBeCloseTo(end(frame), 2);
    expect(eggFootprint(next)).toEqual({ width: next.width, depth: next.depth, height: next.height });
  });

  it("leaves a baked egg alone", () => {
    const baked = { ...halves("screw"), cadBrep: "x" } as unknown as WorkplaneShape;
    expect(pulleySizedPatch(baked, { width: 10 })).toEqual({ width: 10 });
    expect(mcpPulleySizePatch(baked, { width: 10 })).toEqual({});
  });
});

/** The volume, and the edges that do not have a face on both sides. */
function meshFacts(fields: EggFields) {
  const p = createEggGeometry(fields).getAttribute("position");
  const ids = new Map<string, number>();
  const id = (i: number) => {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((value) => Math.round(value * 1e4)).join();
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  const edges = new Map<string, number>();
  let volume = 0;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    [a, b, c].forEach((corner, k) => corner.fromBufferAttribute(p, i + k));
    volume += a.dot(b.clone().cross(c)) / 6;
    const t = [id(i), id(i + 1), id(i + 2)];
    if (new Set(t).size < 3) continue;
    t.forEach((from, k) => {
      const to = t[(k + 1) % 3];
      const key = from < to ? `${from}_${to}` : `${to}_${from}`;
      edges.set(key, (edges.get(key) ?? 0) + (from < to ? 1 : -1));
    });
  }
  return { volume, open: [...edges.values()].filter((count) => count !== 0).length };
}

describe("the egg's sides", () => {
  const drawn = (fields: EggFields) => createEggGeometry(fields).getAttribute("position").count / 3;

  it("follow the size without a count of their own, as before there was one", () => {
    expect([[45, 60], [60, 80], [100, 130], [200, 260], [5, 7]].map(([eggWidth, eggHeight]) => eggSides({ eggWidth, eggHeight }))).toEqual([76, 88, 112, 160, 64]);
    expect(drawn(egg())).toBe(drawn(egg({ sides: 76 })));
  });

  it("are a multiple of 4 from 32 to 512, however they are set", () => {
    expect([1, 33, 90, 9999, Number.NaN].map((sides) => egg({ sides }).sides)).toEqual([32, 32, 92, 512, undefined]);
    expect(makeShapeFromAsset(shapeDefaultsAsset("egg")!, { x: 0, z: 0, elevation: 0 }, { sides: 201 }).sides).toBe(200);
  });

  it.each(EGG_PARTS)("%s: closed and as wide as asked from few to many", { timeout: 60000 }, (parts) => {
    for (const fields of [{ sides: 32 }, { sides: 36, eggWidth: 150, eggHeight: 200, eggHole: 4, eggBase: 0.4 }, { sides: 260 }]) {
      const shape = halves(parts, fields);
      expect(meshFacts(shape).open, `${parts} ${fields.sides}`).toBe(0);
      const size = createEggGeometry(shape).boundingBox!.getSize(new THREE.Vector3());
      // A crack through the widest point leaves a few hundredths of it out, as it always did.
      expect(size.x).toBeCloseTo(shape.width!, parts === "crack" || parts === "broken" ? 1 : 3);
      expect(size.z).toBeCloseTo(shape.depth!, parts === "crack" || parts === "broken" ? 1 : 3);
    }
  });

  it("never eat up the gap between halves that go into each other", () => {
    for (const parts of ["screw", "slip", "click", "hinge"] as EggParts[]) {
      expect(eggSides({ eggParts: parts, eggWidth: 200, eggHeight: 260, sides: 32 })).toBe(160);
      expect(eggSides({ eggParts: parts, eggWidth: 200, eggHeight: 260, sides: 400 })).toBe(400);
    }
    expect(eggSides({ eggParts: "broken", eggWidth: 200, eggHeight: 260, sides: 32 })).toBe(32);
  });

  it("change the mesh only, the exact body is round either way", () => {
    for (const parts of EGG_PARTS) {
      const [plain, fine] = [halves(parts), halves(parts, { sides: 400 })];
      expect(cadModifierEnclosureForShape(fine)).toEqual(cadModifierEnclosureForShape(plain));
      expect(cadModifierProfileForShape(fine)).toEqual(cadModifierProfileForShape(plain));
    }
  });

  it("are kept with Save as default, and are told and taken over the AI bridge", () => {
    const saved = shapeDefaultsFromShape(egg({ sides: 256 }));
    expect(saved).toMatchObject({ sides: 256 });
    expect(shapeDefaultsFromShape(egg())?.sides).toBeUndefined();
    // The settings window and a stored default hold the number the egg is really built with.
    expect(normalizeWorkspaceSettings({ shapeCustomizations: { egg: { sides: 50 } } }).shapeCustomizations.egg?.sides).toBe(52);
    expect(settingKinds.sides).toContain("egg");
    expect(settingKinds.sidesFollowSize).toContain("egg");
    const told = (shape: WorkplaneShape) => mcpShapeSummary(shape).settings;
    expect(told(egg())).toMatchObject({ sides: 76, sidesFollowSize: true });
    expect(told(egg({ sides: 256 }))).toMatchObject({ sides: 256 });
    expect(told(egg({ sides: 256 }))?.sidesFollowSize).toBeUndefined();
  });
});

describe("the egg's crack", () => {
  const everywhere = [3, 4, 9, 24].flatMap((eggTeeth) => [0.02, 0.18, 0.6].flatMap((eggToothHeight) => [0.1, 0.42, 0.52, 0.9].flatMap((eggCrackAt) =>
    [[45, 60], [2, 3], [120, 40]].flatMap(([eggWidth, eggHeight]) => [{}, { eggBase: 0.7, eggHole: 20, eggWall: 10, eggCrackDepth: 10, eggCrackWidth: 10 }].map((extra) => ({ eggTeeth, eggToothHeight, eggCrackAt, eggWidth, eggHeight, ...extra }))))));

  // Every seventh of them, which meets every value of each setting; EGG_FIT=all takes them all.
  it("closes everywhere, clear of the floor, the tip and the string hole, and takes away little", { timeout: 120000 }, () => {
    const wrong: string[] = [];
    for (const fields of everywhere.filter((_, index) => index % 7 === 0 || process.env.EGG_FIT === "all")) {
      const said = JSON.stringify(fields);
      const whole = meshFacts({ ...fields, eggParts: "whole" }).volume;
      const cracked = meshFacts({ ...fields, eggParts: "crack" });
      if (cracked.open || !(cracked.volume < whole) || cracked.volume < 0.6 * whole) wrong.push(`crack ${said} open ${cracked.open} ${cracked.volume / whole}`);
      const plan = eggPlan({ ...fields, eggParts: "broken" });
      const broken = meshFacts({ ...fields, eggParts: "broken" });
      if (broken.open || !(broken.volume > 0) || !(broken.volume < whole)) wrong.push(`broken ${said} open ${broken.open} ${broken.volume / whole}`);
      const crack = plan.crack!;
      if (!(crack.toothHeight > 0) || crack.bottom < plan.wall || crack.top > plan.eggHeight - plan.wall * 0.5) wrong.push(`place ${said}`);
    }
    expect(wrong).toEqual([]);
  });

  // Its tips touched the plate with the wall's outer edge only, the inside half a millimetre above it (Antigravity review).
  it("stands on level flats that go through the whole wall, on every tooth of both shells", () => {
    for (const extra of [{}, { eggTeeth: 3 }, { eggTeeth: 24, eggToothHeight: 0.4 }, { eggWall: 6, eggToothHeight: 0.5 }, { eggWidth: 10, eggHeight: 12 }] as EggFields[]) {
      const fields: EggFields = { ...extra, eggParts: "broken" };
      const plan = eggPlan(fields);
      const crack = plan.crack!;
      const p = createEggGeometry(fields).getAttribute("position");
      const area = [0, 0];
      const near = [Infinity, Infinity];
      for (let i = 0; i < p.count; i += 3) {
        if ([0, 1, 2].some((k) => Math.abs(p.getY(i + k)) > 1e-5)) continue;
        const upper = p.getX(i) + p.getX(i + 1) + p.getX(i + 2) > 0 ? 1 : 0;
        const [ax, az, bx, bz] = [p.getX(i + 1) - p.getX(i), p.getZ(i + 1) - p.getZ(i), p.getX(i + 2) - p.getX(i), p.getZ(i + 2) - p.getZ(i)];
        area[upper] += Math.abs(ax * bz - az * bx) / 2;
        for (const k of [0, 1, 2]) near[upper] = Math.min(near[upper], Math.hypot(p.getX(i + k) - (upper ? plan.upperX : plan.lowerX), p.getZ(i + k)));
      }
      const outside = { radius: plan.radius, lowerAxis: plan.lowerAxis, upperAxis: plan.upperAxis, seam: plan.seam };
      [crack.top, crack.bottom].forEach((z, upper) => {
        const [out, inside] = [eggRoundRadius(outside, z), eggRoundRadius(eggInset(outside, plan.wall), z)];
        const said = `${JSON.stringify(extra)} ${upper ? "upper" : "lower"}`;
        // Where the wall is very thick for its radius, the flat narrows to a point within it.
        expect(near[upper], said).toBeGreaterThan(inside - 0.01);
        expect(near[upper], said).toBeLessThan(Math.max(inside, out / 1.5) + 0.01);
        const narrow = 2 * Math.min(0.3, (0.12 * Math.PI * near[upper]) / crack.teeth);
        expect(area[upper] / crack.teeth, said).toBeGreaterThan(narrow * (out - near[upper]) * 0.9);
      });
    }
  });

  it("has its teeth as high, as many and where they are asked for", () => {
    const { crack } = eggPlan({ eggParts: "crack", eggTeeth: 7, eggToothHeight: 0.2, eggCrackAt: 0.55, eggCrackWidth: 1.5, eggCrackDepth: 1 });
    expect(crack).toMatchObject({ teeth: 7, groove: { width: 1.5, depth: 1 } });
    expect(crack!.middle).toBeCloseTo(33, 9);
    expect(crack!.top - crack!.bottom).toBeCloseTo(12, 9);
    expect(eggPlan({ eggParts: "broken" }).crack!.groove).toBeNull();
    expect(eggPlan({}).crack).toBeNull();
    expect(eggPlan({ eggParts: "screw", eggTeeth: 5 }).crack).toBeNull();
  });

  it("keeps the egg's own size, however small, and one body with its box", () => {
    expect(box(egg({ eggParts: "crack", eggWidth: 3, eggHeight: 4 }))).toEqual([3, 3, 4]);
    expect(eggPlan(egg({ eggParts: "broken", eggWidth: 10, eggHeight: 12 }))).toMatchObject({ eggWidth: 10, eggHeight: 12 });
    expect(keepsRoundFootprint(egg({ eggParts: "crack" }))).toBe(true);
    expect(keepsRoundFootprint(egg({ eggParts: "broken" }))).toBe(false);
  });

  it("goes to the kernel as a part of its own, with its settings", () => {
    for (const eggParts of ["crack", "broken"] as const) {
      const shape = egg({ eggParts, eggTeeth: 5, eggCrackAt: 0.6 });
      expect(cadModifierProfileForShape(shape)).toBeNull();
      expect(cadModifierEnclosureForShape(shape)).toMatchObject({ kind: "egg", fields: { eggParts, eggTeeth: 5, eggCrackAt: 0.6 } });
    }
  });
});

describe("the egg from outside", () => {
  it("takes a width or height given to a new one as the closed egg's", () => {
    const made = makeShapeFromAsset(shapeDefaultsAsset("egg")!, undefined, { eggParts: "slip", width: 60, height: 80 });
    expect(made).toMatchObject({ eggWidth: 60, eggHeight: 80, width: 126, depth: 60 });
  });

  it("follows MCP settings and sizes", () => {
    const shape = egg();
    expect(mcpPulleySizePatch(shape, { eggParts: "screw" })).toMatchObject({ width: 96, depth: 45, eggWidth: 45, eggHeight: 60 });
    expect(mcpPulleySizePatch(shape, { eggWidth: 50, width: 10 })).toMatchObject({ width: 50, eggWidth: 50 });
    expect(mcpPulleySizePatch(shape, { x: 5 })).toEqual({});
    const mine = Object.entries(settingKinds as Record<string, string[]>).filter(([key]) => key.startsWith("egg"));
    expect(mine).toHaveLength(22);
    expect(mine.every(([, kinds]) => kinds.join() === "egg")).toBe(true);
  });

  it("round-trips as a shape default without its box", () => {
    expect(shapeDefaultsFromShape(egg())).toBeNull();
    const entry = shapeDefaultsFromShape(halves("click", { eggWidth: 50, eggGap: 0.3 }));
    expect(entry).toEqual({ eggParts: "click", eggWidth: 50, eggGap: 0.3 });
    const kept = normalizeWorkspaceSettings({ shapeCustomizations: { egg: entry } }).shapeCustomizations.egg;
    expect(makeShapeFromAsset(shapeDefaultsAsset("egg")!, undefined, kept)).toMatchObject({ eggParts: "click", eggWidth: 50, eggGap: 0.3, width: 106 });
  });
});

describe("the egg as an exact body", () => {
  it("is a turned profile whole and a part of its own in halves", () => {
    expect(cadModifierProfileForShape(egg())).toMatchObject({ kind: "revolution" });
    expect(cadModifierEnclosureForShape(egg())).toBeNull();
    expect(cadModifierProfileForShape(halves("screw"))).toBeNull();
    expect(cadModifierEnclosureForShape(halves("screw"))).toMatchObject({ kind: "egg", fields: { eggParts: "screw", eggWidth: 45 } });
  });

  it("is round to a sketch only in one piece", () => {
    expect(keepsRoundFootprint(egg())).toBe(true);
    expect(keepsRoundFootprint(halves("slip"))).toBe(false);
    expect(shapeMeshFootprint(egg())).toBeNull();
    expect(shapeMeshFootprint(halves("slip"))).not.toBeNull();
  });

  it("finds room for its joint on every egg: no wall folds back, the bead is there, and no wall is thinner than its least", () => {
    for (const eggParts of ["screw", "slip", "click"] as const) for (const eggWidth of [20, 45, 80, 160, 1000]) for (const eggHeight of [30, 40, 60, 200, 1000])
      for (const eggWidest of [0.3, 0.42, 0.6]) for (const eggNeck of [4, 8, 40]) for (const eggWall of [0.8, 2, 10]) for (const eggGap of [0.05, 0.2, 0.6]) for (const eggPitch of eggParts === "screw" ? [1.5, 3, 8] : [3]) {
        const fields = { eggParts, eggWidth, eggHeight, eggWidest, eggNeck, eggWall, eggGap, eggPitch, eggHole: 4 };
        const said = JSON.stringify(fields);
        const plan = eggPlan(fields);
        const joint = plan.joint!;
        const shoulder = (joint.mouth - joint.outer) / 0.7;
        expect(joint.neck - joint.tip - shoulder, said).toBeGreaterThan(1.1);
        expect(joint.mouth, said).toBeLessThanOrEqual(plan.radius - 0.5 + 1e-9);
        expect(joint.bore, said).toBeGreaterThan(1);
        expect(joint.outer - joint.gap - joint.depth - joint.bore, said).toBeGreaterThan(1.2 - 1e-9);
        // The skin outside the socket's far corner, measured across the shell.
        const [bead, z] = [joint.bead?.size ?? 0, joint.socket];
        const corner = joint.outer + bead;
        let across = Infinity;
        for (let a = 0; a <= 2000; a += 1) {
          const angle = (a / 2000) * Math.PI / 2;
          across = Math.min(across, Math.hypot(plan.radius * Math.cos(angle) - corner, plan.upperAxis * Math.sin(angle) - z));
        }
        expect(across, said).toBeGreaterThan(1);
        for (const [length, inset] of [[joint.neck, joint.gap], [joint.socket, 0]]) {
          const wall = eggPlainWall(joint, length, inset);
          wall.slice(1).forEach((point, i) => expect(point.z, said).toBeGreaterThan(wall[i].z));
        }
        if (eggParts === "click") expect(joint.bead!.size - joint.gap, said).toBeGreaterThan(0.1);
      }
  });

  it("makes neck and socket as thick as the shell asked for, where there is room", () => {
    for (const eggParts of ["screw", "slip", "click"] as const) {
      const joint = eggPlan({ eggParts, eggWidth: 100, eggHeight: 130, eggWall: 4 }).joint!;
      expect(joint.outer - joint.gap - joint.depth - joint.bore).toBeCloseTo(4, 6);
    }
  });

  it("moves no wall for a pitch or a gap beyond what its joint takes", () => {
    for (const eggParts of ["screw", "click"] as const) for (const [eggWidth, eggHeight, eggWidest, eggNeck] of [[20, 30, 0.6, 4], [45, 60, 0.42, 8], [80, 30, 0.42, 40]]) {
      const fields = { eggParts, eggWidth, eggHeight, eggWidest, eggNeck, eggWall: 2 };
      const { pitchLimit } = eggPlan({ ...fields, eggPitch: 8 }).joint!;
      const most = eggPlan({ ...fields, eggPitch: pitchLimit }).joint!;
      const beyond = eggPlan({ ...fields, eggPitch: 8 }).joint!;
      for (const key of ["outer", "mouth", "bore", "depth", "gap"] as const) expect(beyond[key]).toBeCloseTo(most[key], 6);
      const wide = eggPlan({ ...fields, eggGap: 0.6 }).joint!;
      const widest = eggPlan({ ...fields, eggGap: wide.gapLimit }).joint!;
      for (const key of ["outer", "mouth", "bore"] as const) expect(wide[key]).toBeCloseTo(widest[key], 6);
    }
  });

  it("keeps the bead of an egg made before it could be set, and stands it out by what is asked otherwise", () => {
    const joint = (extra: EggFields) => eggPlan({ eggParts: "click", eggWidth: 45, eggHeight: 60, ...extra }).joint!;
    const old = joint({ eggGap: 0.2 });
    expect(old).toMatchObject({ bite: 0.25, bead: { size: 0.45 } });
    expect(old.outer).toBeCloseTo(19.359, 3);
    expect(joint({ eggGap: 0.2, eggBead: 0.25 })).toEqual(old);
    // The gap makes the bead taller, not what it stands out by.
    for (const eggGap of [0.1, 0.2, 0.3]) for (const eggBead of [0.05, 0.15, 0.25]) {
      const { bead, gap, bite } = joint({ eggGap, eggBead });
      expect(bead!.size - gap).toBeCloseTo(eggBead, 9);
      expect(bite).toBeCloseTo(eggBead, 9);
    }
    const small = eggPlan({ eggParts: "click", eggWidth: 20, eggHeight: 30, eggBead: 0.25 }).joint!;
    expect(small.biteLimit).toBeLessThan(0.12);
    expect(small.bite).toBe(small.biteLimit);
    expect(eggPlan({ eggParts: "slip", eggBead: 0.25 }).joint).toEqual(eggPlan({ eggParts: "slip" }).joint);
  });

  it("starts slipped halves with half the gap, new or switched to, and leaves a gap set by hand", () => {
    const asset = shapeDefaultsAsset("egg")!;
    const made = (saved: ShapeCustomization, play: number | null = null) => makeShapeFromAsset(asset, undefined, withPrinterPlay("egg", saved, play));
    expect(made({})).toMatchObject({ eggGap: 0.2, eggBead: 0.15 });
    expect(made({ eggParts: "slip" }).eggGap).toBe(0.1);
    expect(made({ eggParts: "slip" }, 0.3).eggGap).toBe(0.15);
    expect(made({ eggParts: "screw" }, 0.3).eggGap).toBe(0.3);
    expect(made({ eggParts: "slip", eggGap: 0.2 }, 0.3).eggGap).toBe(0.2);
    // Also from a play beyond the gap's range the new egg says where its gap comes from.
    for (const play of [0, 0.05, 0.3, 1]) for (const eggParts of ["screw", "slip", "click"] as const) {
      expect(fromPrinterPlay("egg.gap", made({ eggParts }, play).eggGap!, play, { eggParts }), `${eggParts} ${play}`).toBe(true);
    }

    // Halves made from one piece have today's hollow, whatever the egg's age.
    expect(eggPartsPatch({ eggGap: 0.2, eggBead: 0.15 }, "slip")).toEqual({ eggParts: "slip", eggGap: 0.1, eggV2: true });
    expect(eggPartsPatch({ eggParts: "slip", eggGap: 0.1 }, "screw")).toEqual({ eggParts: "screw", eggGap: 0.2 });
    expect(eggPartsPatch({ eggGap: 0.3, eggBead: 0.15 }, "slip", 0.3)).toEqual({ eggParts: "slip", eggGap: 0.15, eggV2: true });
    // Made before the play was measured.
    expect(eggPartsPatch({ eggGap: 0.2, eggBead: 0.15 }, "slip", 0.3)).toEqual({ eggParts: "slip", eggGap: 0.15, eggV2: true });
    expect(eggPartsPatch({ eggGap: 0.25 }, "slip")).toEqual({ eggParts: "slip", eggV2: true });
    // An egg from before the bead's setting: today's bead when it is made to click, its own while it clicks.
    expect(eggPartsPatch({ eggGap: 0.2 }, "click")).toEqual({ eggParts: "click", eggGap: 0.2, eggBead: 0.15, eggV2: true });
    expect(eggPartsPatch({ eggParts: "click", eggGap: 0.2 }, "click")).toEqual({ eggParts: "click" });

    // An AI's update goes the same way; what it asks for in the same call wins.
    expect(mcpPulleySizePatch(egg({ eggGap: 0.2 }), { eggParts: "slip" })).toMatchObject({ eggGap: 0.1 });
    expect(mcpPulleySizePatch(egg({ eggGap: 0.2 }), { eggParts: "slip", eggGap: 0.2 })).toMatchObject({ eggGap: 0.2 });
    expect(mcpPulleySizePatch(egg({ eggGap: 0.2 }), { eggParts: "click", eggBead: 0.2 })).toMatchObject({ eggGap: 0.2, eggBead: 0.2 });
    expect(mcpPulleySizePatch(egg({ eggGap: 0.2 }), { eggWidth: 50 })).not.toHaveProperty("eggGap");
  });

  it("saves slipped and clicked halves as default as they are", () => {
    const asset = shapeDefaultsAsset("egg")!;
    const again = (shape: WorkplaneShape, play: number | null) => makeShapeFromAsset(asset, undefined, withPrinterPlay("egg", shapeDefaultsFromShape(shape, {}, play) ?? undefined, play));
    const slip = makeShapeFromAsset(asset, undefined, { eggParts: "slip" });
    expect(shapeDefaultsFromShape(slip)).toEqual({ eggParts: "slip" });
    expect(shapeDefaultsFromShape({ ...slip, eggGap: 0.2 })).toEqual({ eggParts: "slip", eggGap: 0.2 });
    // Still at half the play it goes on following the play.
    expect(shapeDefaultsFromShape({ ...slip, eggGap: 0.15 }, {}, 0.3)).toEqual({ eggParts: "slip" });
    expect(again({ ...slip, eggGap: 0.3 }, 0.3).eggGap).toBe(0.3);
    const click = makeShapeFromAsset(asset, undefined, { eggParts: "click" });
    expect(shapeDefaultsFromShape(click)).toEqual({ eggParts: "click" });
    expect(again({ ...click, eggBead: undefined }, null).eggBead).toBe(0.25);
  });

  it("takes an egg turned into a body of its own as it is, and a kind of halves nobody knows as whole", () => {
    const body = canonicalizeShape({ ...egg(), cadBrep: "x", width: 60, depth: 45 } as WorkplaneShape);
    expect([body.width, body.depth]).toEqual([60, 45]);
    expect(keepsRoundFootprint({ ...egg(), eggParts: "bogus" as EggParts })).toBe(true);
  });

  it("tells every failure of its body in the user's language", () => {
    setLanguage("de");
    try {
      for (const text of ["The egg's lower half came out as 2 shells", "The egg's upper half has no single cone for its thread", "The egg's lower shell came out as 2 solids", "The egg's cracked body came out as 0 solids", "A half of the egg is not a valid solid"]) {
        expect(localizedError(text), text).toBe(MESSAGES_DE["error.solidNotValid"]);
      }
    } finally {
      setLanguage("en");
    }
  });
});

describe("pointed ceiling inside hollow eggs (Discussion #3216)", () => {
  const minSlope = Math.tan((EGG_CEILING_ANGLE * Math.PI) / 180);

  it("is on by default, also for saved designs without the setting, and off for solid eggs", () => {
    expect(eggPlan({ eggParts: "whole" }).pointedCeiling).toBe(false);
    expect(eggPlan({ eggParts: "crack" }).pointedCeiling).toBe(false);
    for (const eggParts of ["broken", "screw", "slip", "click", "hinge"] as const) {
      expect(eggPlan({ eggParts }).pointedCeiling, eggParts).toBe(true);
      expect(eggPlan({ eggParts, eggPointedCeiling: false }).pointedCeiling, eggParts).toBe(false);
    }
    // Solid eggs are unaffected by the flag.
    for (const eggParts of ["whole", "crack"] as const) {
      const on = createEggGeometry({ eggParts, eggPointedCeiling: true }).getAttribute("position").array;
      const off = createEggGeometry({ eggParts, eggPointedCeiling: false }).getAttribute("position").array;
      expect(Buffer.from(on.buffer, on.byteOffset, on.byteLength).equals(Buffer.from(off.buffer, off.byteOffset, off.byteLength)), eggParts).toBe(true);
    }
  });

  it("keeps ceiling slope at least 35 degrees and stays inside the round hollow without cutting neck or socket", () => {
    const cases: EggFields[] = [
      { eggParts: "screw", eggWidth: 75, eggHeight: 100, eggWall: 2 },
      { eggParts: "slip", eggWidth: 45, eggHeight: 60, eggWall: 2 },
      { eggParts: "click", eggWidth: 45, eggHeight: 60, eggWall: 2, eggBase: 0.4, eggHole: 4 },
      { eggParts: "hinge", eggWidth: 45, eggHeight: 60, eggWall: 2 },
      { eggParts: "screw", eggWidth: 20, eggHeight: 30, eggWall: 2, eggNeck: 4 },
      { eggParts: "screw", eggWidth: 45, eggHeight: 60, eggWall: 10 },
      { eggParts: "screw", eggWidth: 45, eggHeight: 60, eggWall: 2, eggHole: 12 },
    ];
    for (const fields of cases) {
      const plan = eggPlan(fields);
      const joint = plan.joint!;
      const rx = plan.radius - plan.wall;
      const upperRz = plan.upperAxis - plan.wall;
      const lowerRz = plan.lowerAxis - plan.wall;
      const upper = eggUpperHollow(plan, joint.outer);
      const lower = eggLowerHollow(plan);
      const said = JSON.stringify(fields);

      // Upper hollow: never drops into socket, never exceeds apex, every ceiling segment >= 35 deg.
      let at = upper.start;
      for (const piece of upper.pieces) {
        if (piece.kind === "line") {
          expect(piece.z, said).toBeGreaterThanOrEqual(plan.seam + joint.socket - 1e-6);
          if (piece.x < at.x - 1e-6 && piece.z > plan.seam + joint.socket + 1e-6) {
            const slope = (piece.z - at.z) / (at.x - piece.x);
            expect(slope, `upper line ${said}`).toBeGreaterThanOrEqual(minSlope - 1e-6);
          }
          if (piece.z < plan.eggHeight - 1e-6) {
            const maxZ = plan.seam + upperRz * Math.sqrt(Math.max(0, 1 - (piece.x / rx) ** 2));
            expect(piece.z, `upper inside ${said}`).toBeLessThanOrEqual(maxZ + 1e-5);
          }
          at = { x: piece.x, z: piece.z };
        } else {
          // End of arc must be at least 35 deg steep: (rz/rx) * cot(end) >= minSlope.
          const slopeAtEnd = (piece.rz / piece.rx) / Math.tan(piece.end);
          expect(slopeAtEnd, `upper arc ${said}`).toBeGreaterThanOrEqual(minSlope - 1e-5);
          at = { x: piece.rx * Math.cos(piece.end), z: piece.cz + piece.rz * Math.sin(piece.end) };
        }
      }

      // Lower hollow: neck bore untouched, every ceiling segment >= 35 deg, stays inside round hollow.
      at = lower.start;
      for (const piece of lower.pieces) {
        if (piece.kind === "line") {
          if (piece.x < at.x - 1e-6) {
            expect(piece.z, `lower below seam ${said}`).toBeLessThanOrEqual(plan.seam + 1e-6);
            expect(piece.z, `lower above wall ${said}`).toBeGreaterThanOrEqual(plan.wall - 1e-6);
            const slope = (at.z - piece.z) / (at.x - piece.x);
            expect(slope, `lower line ${said}`).toBeGreaterThanOrEqual(minSlope - 1e-6);
          }
          if (piece.z < plan.seam - 1e-6) {
            const minZ = Math.max(plan.wall, plan.seam - lowerRz * Math.sqrt(Math.max(0, 1 - (piece.x / rx) ** 2)));
            expect(piece.z, `lower inside ${said}`).toBeGreaterThanOrEqual(minZ - 1e-5);
          }
          at = { x: piece.x, z: piece.z };
        } else {
          const slopeAtEnd = (piece.rz / piece.rx) / Math.tan(Math.abs(piece.end));
          expect(slopeAtEnd, `lower arc ${said}`).toBeGreaterThanOrEqual(minSlope - 1e-5);
          at = { x: piece.rx * Math.cos(piece.end), z: piece.cz + piece.rz * Math.sin(piece.end) };
        }
      }
    }
  });

  it("produces closed meshes for every hollow variant and edge case, and adds plastic inside", { timeout: 60000 }, () => {
    const edgeCases: EggFields[] = [
      { eggWidth: 75, eggHeight: 100, eggWall: 2 },
      { eggWidth: 20, eggHeight: 30, eggWall: 2, eggNeck: 4 },
      { eggWidth: 80, eggHeight: 30, eggWall: 2, eggNeck: 4 },
      { eggWidth: 45, eggHeight: 60, eggWall: 10 },
      { eggWidth: 45, eggHeight: 60, eggWall: 2, eggBase: 0.5, eggHole: 4 },
      { eggWidth: 45, eggHeight: 60, eggWall: 2, eggHole: 12 },
    ];
    for (const eggParts of ["screw", "slip", "click", "hinge", "broken"] as const) {
      for (const extra of edgeCases) {
        const on = meshFacts({ eggParts, ...extra, eggPointedCeiling: true });
        const off = meshFacts({ eggParts, ...extra, eggPointedCeiling: false });
        const said = `${eggParts} ${JSON.stringify(extra)}`;
        expect(on.open, `on ${said}`).toBe(0);
        expect(off.open, `off ${said}`).toBe(0);
        expect(on.volume, `vol ${said}`).toBeGreaterThan(off.volume);
      }
    }
    // Broken shells with extreme crack positions stay closed and clear of the crack rim.
    for (const eggCrackAt of [0.1, 0.9]) {
      const plan = eggPlan({ eggParts: "broken", eggCrackAt, eggToothHeight: 0.3 });
      const ceilings = eggBrokenCeilings(plan);
      if (ceilings.lower) expect(ceilings.lower.z).toBeLessThanOrEqual(plan.crack!.bottom + 1e-9);
      if (ceilings.upper) expect(ceilings.upper.z).toBeGreaterThanOrEqual(plan.crack!.top - 1e-9);
      expect(meshFacts({ eggParts: "broken", eggCrackAt, eggToothHeight: 0.3 }).open).toBe(0);
    }
  });

  it("saves off as a shape default and omits default on", () => {
    expect(shapeDefaultsFromShape(halves("screw", { eggPointedCeiling: true }))).toEqual({ eggParts: "screw" });
    const entry = shapeDefaultsFromShape(halves("screw", { eggPointedCeiling: false }));
    expect(entry).toEqual({ eggParts: "screw", eggPointedCeiling: false });
    const kept = normalizeWorkspaceSettings({ shapeCustomizations: { egg: entry } }).shapeCustomizations.egg;
    expect(makeShapeFromAsset(shapeDefaultsAsset("egg")!, undefined, kept)).toMatchObject({ eggParts: "screw", eggPointedCeiling: false });
  });
});
