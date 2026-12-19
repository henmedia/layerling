import * as THREE from "three";
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { groupOpensAsDrawn, restoreGroupedChildren } from "@/lib/editorBooleans";
import { localGroupBounds } from "@/lib/editorMeshCore";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { shapeGeometrySignature } from "@/components/workplane/viewportShapeObjects";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { textDisplayGeometry } from "@/lib/textFill";
import { loadTextFonts } from "@/lib/textFonts";
import { createTextGeometry, curvedTextLayout, curvedTextPatch, startingTextPath, textGlyphShapes, textPathMiddle } from "@/lib/textGeometry";
import { normalizeTextPath, scaledTextPath, textPathFromParams, textPathFromSketch, textPathLength, textPathRun, textPathSketch, waveTextPath } from "@/lib/textPath";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { SketchProfile, TextPath, WorkplaneShape } from "@/types/layerling";

// Discussion #1853: text along a curve of its own, drawn in the sketch view.
const text = (overrides: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id: "t", name: "Text", kind: "text", color: "#ff0000", x: 0, z: 0, elevation: 0, rotation: 0,
  width: 60, depth: 12, height: 3, size: 60, text: "Along AV", font: "Sans", textKerning: true, ...overrides,
});
const onPath = (path: TextPath, overrides: Partial<WorkplaneShape> = {}) => {
  const shape = text(overrides);
  return { ...shape, ...curvedTextPatch(shape, { textPath: path, textSize: 6 }) };
};
let counter = 0;
const makeId = (prefix: string) => `${prefix}-${(counter += 1)}`;

/** A circle's arc from one angle to another (0 at the top, clockwise) as Bezier sides. */
function arc(radius: number, from: number, to: number, sides = 8): TextPath {
  const step = (to - from) / sides;
  const reach = (4 / 3) * Math.tan(step / 4) * radius;
  return {
    points: Array.from({ length: sides + 1 }, (_, index) => {
      const a = from + index * step;
      const at = { x: radius * Math.sin(a), z: -radius * Math.cos(a) };
      const way = { x: Math.cos(a) * reach, z: Math.sin(a) * reach };
      return { ...at, ...(index ? { in: { x: at.x - way.x, z: at.z - way.z } } : {}), ...(index < sides ? { out: { x: at.x + way.x, z: at.z + way.z } } : {}) };
    }),
  };
}
const reversed = (path: TextPath): TextPath => ({ ...path, points: [...path.points].reverse().map((point) => ({ x: point.x, z: point.z, ...(point.out ? { in: point.out } : {}), ...(point.in ? { out: point.in } : {}) })) });
const places = (shape: WorkplaneShape) => curvedTextLayout(shape).glyphs.map(({ matrix }) => matrix.elements);
const expectSame = (a: number[][], b: number[][], digits = 2) => {
  expect(a).toHaveLength(b.length);
  a.forEach((matrix, index) => matrix.forEach((value, at) => expect(value).toBeCloseTo(b[index][at], digits)));
};

describe("text on its own curve (Discussion #1853)", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  it.each([{}, { textFlipped: true }, { textLetterWidth: 140 }, { textSpacing: 30 }])("lays the letters on an arc as text on a circle (%o)", (settings) => {
    const circle = text({ textCurved: true, textRadius: 40, textSize: 6, ...settings });
    expectSame(places({ ...circle, textPath: arc(40, -2, 2) }), places(circle));
  });

  it("lays the letters along the bottom of a circle as a circle does, read from left to right", () => {
    const circle = text({ textCurved: true, textRadius: 40, textSize: 6, textInward: true });
    expectSame(places({ ...circle, textInward: undefined, textPath: arc(40, Math.PI - 2, Math.PI + 2) }), places(circle));
  });

  it("reads the same whichever way the curve was drawn", () => {
    const wave = waveTextPath(60);
    expectSame(places(onPath(reversed(wave))), places(onPath(wave)), 4);
  });

  it("stands as a straight line on a straight curve", () => {
    const shape = onPath({ points: [{ x: -50, z: 0 }, { x: 50, z: 0 }] });
    places(shape).forEach((matrix) => {
      expect(matrix[0]).toBeCloseTo(1, 6);
      expect(matrix[14]).toBeCloseTo(0, 6);
    });
  });

  it("makes letters smaller when the curve is too short, and keeps them on it", () => {
    for (const upright of [false, true]) {
      const path: TextPath = { points: [{ x: 0, z: 0 }, { x: 12, z: 0 }], ...(upright ? { upright } : {}) };
      const shape = onPath(path);
      expect(curvedTextLayout(shape).options.size).toBeLessThan(6);
      expect(shape.width).toBeLessThanOrEqual(12.1);
    }
  });

  it("keeps upright letters upright and apart on a steep curve", () => {
    const shape = onPath({ points: [{ x: 0, z: 60 }, { x: 0, z: -60 }], upright: true }, { text: "HHHH" });
    const placed = places(shape);
    placed.forEach((matrix) => expect(matrix[0]).toBeCloseTo(1, 6));
    // From the bottom up, each letter clear of the one before: a capital is about 0.7 of the size.
    placed.slice(1).forEach((matrix, index) => expect(placed[index][14] - matrix[14]).toBeGreaterThan(6 * 0.72));
  });

  it("puts the text at the top of a closed curve, outside, and at the bottom inside with the other side", () => {
    const square: TextPath = { points: [{ x: 30, z: -30 }, { x: 30, z: 30 }, { x: -30, z: 30 }, { x: -30, z: -30 }], closed: true };
    const middle = (shape: WorkplaneShape) => textPathMiddle(shape);
    expect(middle(onPath(square)).x).toBeCloseTo(0, 0);
    expect(middle(onPath(square)).z).toBeLessThan(-30);
    const other = onPath(square, { textInward: true });
    expect(middle(other).x).toBeCloseTo(0, 0);
    expect(middle(other).z).toBeGreaterThan(20);
    expect(middle(other).z).toBeLessThan(30);
    expectSame(places(onPath(reversed(square))), places(onPath(square)), 4);
  });

  it("keeps the curve where it lies while the words change, also turned and mirrored", () => {
    for (const pose of [{}, { rotation: 35 }, { rotation: 20, mirrorX: true }]) {
      const before = { ...onPath(waveTextPath(80), { text: "Along" }), x: 12, z: -7, ...pose } as WorkplaneShape;
      const after = { ...before, ...curvedTextPatch(before, { text: "Along the way" }) };
      const origin = (shape: WorkplaneShape) => {
        const middle = textPathMiddle(shape);
        const turn = THREE.MathUtils.degToRad(shape.rotation);
        const v = new THREE.Vector3(middle.x * (shape.mirrorX ? -1 : 1), 0, middle.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn);
        return { x: shape.x - v.x, z: shape.z - v.z };
      };
      expect(origin(after).x).toBeCloseTo(origin(before).x, 3);
      expect(origin(after).z).toBeCloseTo(origin(before).z, 3);
    }
  });

  it("scales the curve with the letters when the box is resized", () => {
    const before = onPath(waveTextPath(60));
    const after = { ...before, ...curvedTextPatch(before, { width: before.width * 2, depth: before.depth! * 2 }) };
    expect(after.textSize).toBeCloseTo(12, 1);
    expect(textPathLength(after.textPath!)).toBeCloseTo(textPathLength(before.textPath!) * 2, 0);
    expect(after.x).toBe(before.x);
    expect(after.width).toBeCloseTo(before.width * 2, 0);
  });

  it("draws the letters inside its box and the exact outlines on them", () => {
    const shape = onPath(startingTextPath(text()));
    const geometry = createTextGeometry(shape);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    expect(box.max.x - box.min.x).toBeCloseTo(shape.width, 1);
    expect(box.max.z - box.min.z).toBeCloseTo(shape.depth!, 1);
    const outlines = new THREE.Box2();
    textGlyphShapes(shape)!.glyphs.forEach(({ glyph, map }) => glyph.extractPoints(8).shape.forEach((point) => { const at = map(point); outlines.expandByPoint(new THREE.Vector2(at.x, at.z)); }));
    expect(outlines.min.x).toBeCloseTo(box.min.x, 1);
    expect(outlines.max.y).toBeCloseTo(box.max.z, 1);
  });

  it("leaves column and ring behind, and goes when the text is straight or a ring again", () => {
    const start = text({ textCurved: true, textRadius: 30, textSize: 6, textVertical: true });
    const shape = { ...start, ...curvedTextPatch(start, { textPath: waveTextPath(60) }) };
    expect(shape.textVertical).toBeUndefined();
    expect({ ...shape, ...curvedTextPatch(shape, { textCurved: false }) }.textPath).toBeUndefined();
    expect({ ...shape, ...curvedTextPatch(shape, { textFullCircle: true }) }.textPath).toBeUndefined();
  });

  it("goes to the sketch view and back unchanged", () => {
    for (const path of [waveTextPath(60), arc(20, 0, 2), { points: [{ x: 0, z: 0 }, { x: 5, z: 5 }, { x: 20, z: 0 }], closed: true, upright: true }] as TextPath[]) {
      const back = textPathFromSketch(textPathSketch(path, makeId), Boolean(path.upright));
      if (!("path" in back)) throw new Error("no path");
      expect(textPathLength(back.path)).toBeCloseTo(textPathLength(path), 6);
      expect(Boolean(back.path.closed)).toBe(Boolean(path.closed));
      expect(Boolean(back.path.upright)).toBe(Boolean(path.upright));
      const a = textPathRun(path, false);
      const b = textPathRun(back.path, false);
      [0.1, 0.4, 0.8].forEach((share) => expect(Math.hypot(a.at(a.middle + share * 5).x - b.at(b.middle + share * 5).x, a.at(a.middle + share * 5).z - b.at(b.middle + share * 5).z)).toBeLessThan(1e-6));
    }
  });

  it("comes back from the sketch view point for point, so Finish without a change makes no undo step (gp15-06)", () => {
    // An open curve came back read from its far end: the same letters, but another curve to the undo history.
    for (const path of [waveTextPath(60), arc(20, 0, 2), { points: [{ x: 0, z: 0 }, { x: 20, z: 5 }, { x: 40, z: 0 }], upright: true }] as TextPath[]) {
      const back = textPathFromSketch(textPathSketch(path, makeId), Boolean(path.upright));
      expect(back).toEqual({ path });
    }
  });

  it("says what is wrong with a sketch that is not one line", () => {
    const empty: SketchProfile = { points: [], segments: [], images: [] };
    expect(textPathFromSketch(empty, false)).toEqual({ problem: "none" });
    const a = textPathSketch(waveTextPath(60), makeId);
    const b = textPathSketch(waveTextPath(30), makeId);
    expect(textPathFromSketch({ ...a, points: [...a.points, ...b.points], segments: [...a.segments, ...b.segments] }, false)).toEqual({ problem: "many" });
    // A construction line beside the drawn one does not count; alone it is the curve.
    const help = b.segments.map((segment) => ({ ...segment, construction: true }));
    expect("path" in textPathFromSketch({ ...a, points: [...a.points, ...b.points], segments: [...a.segments, ...help] }, false)).toBe(true);
    expect("path" in textPathFromSketch({ ...b, segments: help }, false)).toBe(true);
  });

  it("refuses what is no curve and takes points from a call", () => {
    for (const bad of [null, {}, { points: [[0, 0]] }, { points: [[0, 0], [0, 0.1]] }, { points: [[0, 0], [NaN, 4]] }, { points: [[0, 0], { x: 9, z: 0, in: 4 }] }]) {
      expect(normalizeTextPath(bad)).toBeUndefined();
      expect(() => textPathFromParams(bad)).toThrow(/textPath/);
    }
    const points = [[0, 0], [20, -10], [40, 0], [60, 10]];
    const smooth = textPathFromParams({ points });
    expect(smooth.points[1].in).toBeDefined();
    expect(textPathFromParams({ points, smooth: false }).points[1].in).toBeUndefined();
    expect(textPathLength(smooth)).toBeGreaterThan(textPathLength(textPathFromParams({ points, smooth: false })));
  });

  it("is told apart, drawn again and kept in a file, but not in the defaults", async () => {
    const shape = onPath(waveTextPath(60));
    const other = { ...shape, textPath: scaledTextPath(shape.textPath!, 1.01) };
    expect(workplaneShapesEqual(shape, { ...shape, textPath: structuredClone(shape.textPath) })).toBe(true);
    expect(workplaneShapesEqual(shape, other)).toBe(false);
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature(other));
    const defaults = shapeDefaultsFromShape(shape);
    expect(defaults?.textCurved).toBeUndefined();
    expect(defaults?.width).toBeUndefined();
    const file = await exportLylProject({
      projectId: "p", projectName: "Curve", createdAt: 1, modifiedAt: 2, shapes: [shape], history: [editorHistoryEntry([shape], [])], historyIndex: 0,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = await importLylProject(file);
    const back = restored.shapes.find((entry) => entry.kind === "text")!;
    expect(back.textPath).toEqual(shape.textPath);
    expect(back.width).toBeCloseTo(shape.width, 3);
    // A file written elsewhere may hold its points as [x, z]: they come back as the points the layout reads.
    const short = { ...shape, textPath: { points: [[0, 0], [40, 0]] } as unknown as TextPath };
    const foreign = await importLylProject(await exportLylProject({
      projectId: "p", projectName: "Curve", createdAt: 1, modifiedAt: 2, shapes: [short], history: [editorHistoryEntry([short], [])], historyIndex: 0,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    }));
    expect(foreign.shapes.find((entry) => entry.kind === "text")!.textPath).toEqual({ points: [{ x: 0, z: 0 }, { x: 40, z: 0 }] });
  });

  it("joins letters that overlap in a tight bend, and draws an outline on the curve", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    const solid = (geometry: THREE.BufferGeometry) => {
      const at = geometry.index ? geometry.toNonIndexed().attributes.position : geometry.attributes.position;
      const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      let volume = 0;
      for (let index = 0; index < at.count; index += 3) volume += a.fromBufferAttribute(at, index).dot(b.fromBufferAttribute(at, index + 1).cross(c.fromBufferAttribute(at, index + 2))) / 6;
      return volume;
    };
    const bent = onPath({ points: [{ x: -14, z: 0 }, { x: 0, z: -10 }, { x: 14, z: 0 }] }, { text: "WWWWW", textInward: true });
    const loose = solid(createTextGeometry(bent));
    expect(solid(textDisplayGeometry(bent))).toBeLessThan(loose * 0.99);
    const wave = onPath(waveTextPath(90));
    expect(solid(textDisplayGeometry(wave))).toBeCloseTo(solid(createTextGeometry(wave)), 0);
    const outline = textDisplayGeometry({ ...wave, textStroke: { width: 0.6, align: "outside" } });
    outline.computeBoundingBox();
    const plain = createTextGeometry(wave);
    plain.computeBoundingBox();
    expect(Math.abs(outline.boundingBox!.max.x - plain.boundingBox!.max.x)).toBeLessThan(1);
    expect(Math.abs(outline.boundingBox!.min.z - plain.boundingBox!.min.z)).toBeLessThan(1);
  });

  it("stays a curve a file can hold, however small or large the box is pulled", () => {
    const closed = onPath({ points: [{ x: -6, z: 4 }, { x: 0, z: -6 }, { x: 6, z: 4 }], closed: true });
    for (const factor of [0.0001, 0.01, 1e8]) {
      const scaled = { ...closed, ...curvedTextPatch(closed, { width: closed.width! * factor, depth: closed.depth! * factor }) };
      expect(normalizeTextPath(scaled.textPath)).toEqual(scaled.textPath);
      expect(scaled.textSize).toBeGreaterThanOrEqual(0.5);
      expect(places(scaled).flat().every(Number.isFinite)).toBe(true);
    }
    const at = textPathRun({ points: [{ x: 0, z: 0 }, { x: 0, z: 0 }], closed: true }, false).at(0);
    expect(at).toEqual({ x: 0, z: 0 });
  });

  it.each(["curve", "circle"])("comes out of a resized group with letters and %s of the new size", (along) => {
    const part = along === "curve" ? onPath(waveTextPath(60)) : { ...text(), ...curvedTextPatch(text(), { textCurved: true, textRadius: 30, textSize: 6 }) };
    const child = { ...part, x: 0, z: 0 };
    const group = { ...child, id: "g", kind: "group", textCurved: undefined, textPath: undefined, width: child.width * 2, depth: child.depth * 2, groupedShapes: [child] } as unknown as WorkplaneShape;
    const [opened] = restoreGroupedChildren(group);
    expect(opened.width / child.width).toBeCloseTo(2, 2);
    expect(opened.textSize).toBeCloseTo(child.textSize! * 2, 2);
    if (child.textPath) expect(textPathLength(opened.textPath!) / textPathLength(child.textPath)).toBeCloseTo(2, 2);
    else expect(opened.textRadius).toBeCloseTo(60, 2);
    // And the next change of the words keeps that size.
    expect({ ...opened, ...curvedTextPatch(opened, { text: "Along AV." }) }.width).toBeGreaterThan(child.width * 1.9);
    expect(restoreGroupedChildren({ ...group, width: child.width, depth: child.depth })[0].textSize).toBe(child.textSize);
  });

  it("comes out of a resized group as it was drawn: the line round the letters grows too, and an uneven stretch stays a mesh", () => {
    const child = { ...onPath(waveTextPath(60), { textStroke: { width: 2, align: "outside" } }), x: 0, z: 0 };
    // A group is as large as its parts' bodies, here with the corners of the line.
    const bounds = (part: WorkplaneShape) => localGroupBounds([part]);
    const group = (sx: number, sz: number, part = child) => ({ ...part, id: "g", kind: "group", textCurved: undefined, textPath: undefined, textStroke: undefined, width: (bounds(part).maxX - bounds(part).minX) * sx, depth: (bounds(part).maxZ - bounds(part).minZ) * sz, groupedShapes: [part] }) as unknown as WorkplaneShape;
    const [opened] = restoreGroupedChildren(group(2, 2));
    expect(opened.textStroke!.width).toBeCloseTo(4, 3);
    expect(opened.width / child.width).toBeCloseTo(2, 2);
    expect(opened.depth! / child.depth!).toBeCloseTo(2, 2);
    expect(groupOpensAsDrawn(group(2, 2))).toBe(true);
    expect(groupOpensAsDrawn(group(2, 1))).toBe(false);
    // Also when the text stands in a group of its own inside the stretched one.
    const inner = group(1, 1);
    expect(groupOpensAsDrawn(group(2, 2, inner as typeof child))).toBe(true);
    expect(groupOpensAsDrawn(group(2, 1, inner as typeof child))).toBe(false);
    // Letters on a circle stop at 0.5 mm, as they are drawn.
    const ring = { ...text(), ...curvedTextPatch(text(), { textCurved: true, textRadius: 30, textSize: 0.8 }) };
    expect({ ...ring, ...curvedTextPatch(ring, { width: ring.width * 0.5, depth: ring.depth! * 0.5 }) }.textSize).toBe(0.5);
    // A font of one's own that is not here yet cannot be measured: only the box follows.
    const foreign = { ...child, textStroke: undefined, font: "custom:0123456789abcdef" };
    expect(restoreGroupedChildren(group(2, 2, foreign as typeof child))[0].textSize).toBe(child.textSize);
  });
});
