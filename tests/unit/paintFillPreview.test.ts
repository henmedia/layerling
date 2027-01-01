// @vitest-environment jsdom
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { clearPaintFillDrag, followPaintFillDrag, lightPaintFillArea, movePaintFillDrag, startPaintFillDrag } from "@/components/workplane/paintFillDrag";
import { syncPaintFillPreview, type PaintFillPreview } from "@/components/workplane/paintFillPreview";
import { pickPaintFace, pickShownColor } from "@/components/workplane/viewportPicking";
import { applySectionClipping, createShapeObject } from "@/components/workplane/viewportShapeObjects";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { DEFAULT_PAINT_TOOL, normalizePaintStroke, normalizePaintTool, PAINT_MAX_ANGLE, PAINT_MIN_ANGLE, steppedFillAngle, type PaintStroke } from "@/lib/paint";
import { withPaintColorReplaced } from "@/lib/paintColorReplace";
import { clearPaintedMeshCache, fillStrokesThatPaint, forgetPaintFillAreas, paintBodyMatrix, paintedBodyMesh, paintFillArea, paintStrokeAt, preparePaintFillAreas, shownPaintColors, type PaintBrushSample, type PaintFillArea } from "@/lib/paintMesh";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The paint tool's fill shows what a click would paint before the click (Discussion #3232): paintFillArea finds the faces,
 * paintFillPreview.ts draws them. With it came the colour picker (pickShownColor) and a colour replaced everywhere
 * (withPaintColorReplaced).
 */

const RED = "#e03131";
const GREEN = "#2f9e44";
const BLUE = "#4dabf7";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = Promise.resolve(runtime);
});

beforeEach(() => clearPaintedMeshCache());

function body(kind: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  const made = makeShapeFromAsset({ ...asset, name: kind }, { x: 0, z: 0, elevation: 0 }, { width: 20, depth: 20, height: 20 });
  return canonicalizeShape({ ...made, id: `fill-${kind}`, width: 20, depth: 20, height: 20, size: 20, color: BLUE, ...patch } as WorkplaneShape);
}

/** A mesh body of its own from triangles, as an import has them; `faces` nine numbers each. */
function mesh(faces: number[][], patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const positions = faces.flat();
  return {
    ...body("box"), kind: "mesh", id: "fill-mesh",
    importedMesh: { positions, normals: [], triangleCount: faces.length, baseWidth: 20, baseDepth: 20, baseHeight: 20, sourceFormat: "stl", sourceName: "part.stl" }, ...patch,
  } as unknown as WorkplaneShape;
}

const inWorld = (shape: WorkplaneShape, point: [number, number, number], normal: [number, number, number]) => {
  const matrix = paintBodyMatrix(shape);
  return { point: new THREE.Vector3(...point).applyMatrix4(matrix), normal: new THREE.Vector3(...normal).transformDirection(matrix) };
};

const key = (corners: number[][]) => corners.map((corner) => corner.map((value) => (Math.round(value * 1e3) / 1e3 + 0).toFixed(3)).join(",")).sort().join("|");

const areaFaces = (area: PaintFillArea) => Array.from({ length: area.faces.length / 3 }, (_, face) =>
  key([0, 1, 2].map((corner) => Array.from(area.positions.slice(area.faces[face * 3 + corner] * 3, area.faces[face * 3 + corner] * 3 + 3))))).sort();

/** The faces a click paints: those whose colour is another one with the stroke than without it. */
function clickedFaces(shape: WorkplaneShape, stroke: PaintStroke) {
  const color = "#010203";
  const painted = paintedBodyMesh({ ...shape, paint: [...(shape.paint ?? []), { ...stroke, color }] })!;
  return painted.faces.flatMap((face, at) => (painted.colors[at] === color ? [key(face.map((corner) => painted.vertices[corner]))] : [])).sort();
}

describe("the area a fill would cover", () => {
  const circle = () => normalizePaintStroke({ mode: "circle", color: GREEN, size: [20, 20, 20], point: [0, 10, 10], normal: [0, 0, 1], diameter: 8 })!;
  const top: [[number, number, number], [number, number, number]] = [[2, 20, 3], [0, 1, 0]];
  const front: [[number, number, number], [number, number, number]] = [[7, 4, 10], [0, 0, 1]];
  const cases: Array<[string, () => WorkplaneShape, [[number, number, number], [number, number, number]], number]> = [
    ["a box's top", () => body("box"), top, 30],
    ["a whole box at 90°", () => body("box"), top, 90],
    ["a cylinder's wall", () => body("cylinder"), [[0, 9, 10], [0, 0, 1]], 30],
    ["one facet of a cylinder at 1°", () => body("cylinder"), [[0, 9, 10], [0, 0, 1]], 1],
    ["a box turned, mirrored, moved and lifted", () => body("box", { x: 14, z: -9, elevation: 6, rotation: 33, rotationX: 20, rotationZ: -50, mirrorX: true }), front, 30],
    ["a face with a circle cut into it", () => body("box", { paint: [circle()] }), front, 30],
    ["the circle itself, which the face runs on over", () => body("box", { paint: [circle()] }), [[0, 10, 10], [0, 0, 1]], 30],
    ["a twisted box", () => body("box", { extrudeTwist: 40 }), top, 30],
    ["a body resized since it was painted", () => body("box", { width: 40, size: 40, paint: [circle()] }), front, 30],
    // Two sides of a box alone: an open mesh, in triangles that share no corner.
    ["an open mesh", () => mesh([[-10, 0, 10, 10, 0, 10, 10, 20, 10], [-10, 0, 10, 10, 20, 10, -10, 20, 10], [-10, 20, 10, 10, 20, 10, 10, 20, -10], [-10, 20, 10, 10, 20, -10, -10, 20, -10]]), front, 30],
  ];
  it.each(cases)("is what the click paints: %s", (_, make, [point, normal], angle) => {
    const shape = make();
    const at = inWorld(shape, point, normal);
    const stroke = paintStrokeAt(shape, at.point, at.normal, normalizePaintTool({ ...DEFAULT_PAINT_TOOL, angle }))!;
    // Asked before the click as the pointer does, and again on a body measured anew.
    const area = paintFillArea(shape, at.point, at.normal, angle)!;
    expect(area.faces.length).toBeGreaterThan(0);
    const painted = clickedFaces(shape, stroke);
    expect(areaFaces(area)).toEqual(painted);
    clearPaintedMeshCache();
    expect(clickedFaces(shape, stroke)).toEqual(painted);
  });

  it("covers a group cut into one body, and a hole's wall in it", async () => {
    const hole = body("cylinder", { id: "hole", hole: true, width: 8, depth: 8, size: 8, height: 30, elevation: -5 });
    const cut = canonicalizeShape((await buildGroupedShapeFromSelection([body("box"), hole], 100_000)).group!);
    const at = inWorld(cut, [0, 10, 4], [0, 0, -1]);
    const area = paintFillArea(cut, at.point, at.normal, 30)!;
    expect(areaFaces(area)).toEqual(clickedFaces(cut, paintStrokeAt(cut, at.point, at.normal, DEFAULT_PAINT_TOOL)!));
    // The hole's wall alone: every corner four millimetres from its axis.
    for (const corner of area.faces) expect(Math.hypot(area.positions[corner * 3], area.positions[corner * 3 + 2])).toBeCloseTo(4, 1);
  });

  it("has a line round it, nothing where it closes on itself, and none for a point beside the body", () => {
    const box = body("box");
    const at = inWorld(box, ...top);
    const area = paintFillArea(box, at.point, at.normal, 30)!;
    let length = 0;
    for (let end = 0; end < area.border.length; end += 2) {
      const [a, b] = [area.border[end], area.border[end + 1]].map((corner) => new THREE.Vector3().fromArray(area.positions, corner * 3));
      length += a.distanceTo(b);
      expect([a.y, b.y]).toEqual([20, 20]);
    }
    expect(length).toBeCloseTo(80, 6);
    expect(paintFillArea(box, at.point, at.normal, 90)!.border).toHaveLength(0);
    expect(paintFillArea(box, { x: 0, y: 40, z: 0 }, at.normal, 30)).toBeNull();
    expect(paintFillArea(box, at.point, { x: 0, y: 0, z: 0 }, 30)).toBeNull();
  });

  it("stays the same object while the pointer moves in it, and changes with the place, the angle and the paint", () => {
    const box = body("box");
    const at = (point: [number, number, number], normal: [number, number, number], shape = box, angle = 30) => {
      const world = inWorld(shape, point, normal);
      return paintFillArea(shape, world.point, world.normal, angle)!;
    };
    const first = at(...top);
    expect(at([-9, 20, 9], [0, 1, 0])).toBe(first);
    // Moved or renamed, the body has the same surface.
    expect(at([-9, 20, 9], [0, 1, 0], { ...box, x: 30, name: "Lid" })).toBe(first);
    expect(at(...front)).not.toBe(first);
    expect(at(...top)).not.toBe(first);
    const wide = at(...top, box, 90);
    expect(wide.faces.length).toBe(36);
    expect(at(...top, box, 30).faces.length).toBe(6);
    // Painted, undone, painted over in part: the colour the area has now goes along.
    const world = inWorld(box, ...top);
    const red = { ...box, paint: [paintStrokeAt(box, world.point, world.normal, normalizePaintTool({ color: RED }))!] };
    expect(at(...top, box).color).toBeNull();
    expect(at(...top, red).color).toBe(RED);
    expect(at(...front, red).color).toBeNull();
    expect("color" in at(...top, red, 90)).toBe(false);
    expect(at(...top, box).color).toBeNull();
    const cut = { ...box, paint: [circle()] };
    expect("color" in at(...front, cut)).toBe(false);
    expect(at(...front, cut).faces.length).toBeGreaterThan(at(...front, box).faces.length);
  });

  it("finds the same once the bodies were measured ahead, or let go", () => {
    const box = body("box");
    const world = inWorld(box, ...top);
    preparePaintFillAreas([box, body("cylinder")]);
    const area = paintFillArea(box, world.point, world.normal, 30)!;
    forgetPaintFillAreas();
    const again = paintFillArea(box, world.point, world.normal, 30)!;
    expect(again).not.toBe(area);
    expect(areaFaces(again)).toEqual(areaFaces(area));
  });
});

describe("the fill's angle by the mouse wheel", () => {
  it("goes through every stop up and down again, and ends at 1 and 90", () => {
    const up = [PAINT_MIN_ANGLE];
    while (up[up.length - 1] < PAINT_MAX_ANGLE) up.push(steppedFillAngle(up[up.length - 1], 1));
    expect(up).toContain(DEFAULT_PAINT_TOOL.angle);
    expect(up.length).toBeLessThan(40);
    const down = [PAINT_MAX_ANGLE];
    while (down[down.length - 1] > PAINT_MIN_ANGLE) down.push(steppedFillAngle(down[down.length - 1], -1));
    expect(down.reverse()).toEqual(up);
    expect(steppedFillAngle(PAINT_MAX_ANGLE, 1)).toBe(90);
    expect(steppedFillAngle(PAINT_MIN_ANGLE, -1)).toBe(1);
    // An angle typed in between goes to the next stop, not past it.
    expect([steppedFillAngle(31, 1), steppedFillAngle(31, -1), steppedFillAngle(7.5, 1), steppedFillAngle(7.5, -1)]).toEqual([32, 30, 8, 7]);
  });
});

/** The bodies as the view holds them, seen from the front and above, for a pointer at (200, 200) on `target`. */
function view(shapes: WorkplaneShape[], target: [number, number, number] = [0, 20, 0], from: [number, number, number] = [0, 120, 60]) {
  const shapeLayer = new THREE.Group();
  shapes.forEach((shape) => shapeLayer.add(createShapeObject(shape, false, () => undefined)));
  shapeLayer.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
  camera.position.set(...from);
  camera.lookAt(...target);
  camera.updateMatrixWorld(true);
  const scene = new THREE.Scene();
  scene.add(shapeLayer);
  return {
    renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }) } },
    pointer: new THREE.Vector2(), raycaster: new THREE.Raycaster(), camera, scene, shapeLayer, sectionPlane: null, needsRender: false,
    shapeRecords: new Map(shapes.map((shape) => [shape.id, { shape }])),
  } as unknown as ThreeState;
}

describe("the area lit up in the view", () => {
  const spot = { x: 200, y: 200 };
  const paint = (shapes: WorkplaneShape[], more: Partial<PaintFillPreview> = {}): PaintFillPreview => ({ shapeIds: shapes.map((shape) => shape.id), color: RED, angle: 30, shapes, ...more });
  const drawn = (state: ThreeState) => {
    const layer = state.paintFillLayer;
    if (!layer?.visible || !layer.children.length) return null;
    const [faces, border] = layer.children as [THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>, THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>];
    return { faces, border, color: `#${faces.material.color.getHexString()}`, tinted: faces.visible, count: faces.geometry.getIndex()!.count / 3 };
  };

  it("shows the face under the pointer in the colour it would get, and draws again only when that changes", () => {
    const box = body("box", { rotation: 30, x: 0 });
    const state = view([box]);
    syncPaintFillPreview(state, spot, paint([box]));
    const lit = drawn(state)!;
    expect([lit.color, lit.tinted, lit.count]).toEqual([RED, true, 2]);
    expect(state.needsRender).toBe(true);
    // It lies where the body stands.
    const corner = new THREE.Vector3().fromBufferAttribute(lit.faces.geometry.getAttribute("position"), lit.faces.geometry.getIndex()!.getX(0)).applyMatrix4(state.paintFillLayer!.matrix);
    expect(corner.y).toBeCloseTo(20, 6);
    state.needsRender = false;
    syncPaintFillPreview(state, { x: 203, y: 198 }, paint([box]));
    expect(state.needsRender).toBe(false);
    expect(drawn(state)!.faces).toBe(lit.faces);
    syncPaintFillPreview(state, spot, paint([box], { color: GREEN }));
    expect([drawn(state)!.color, drawn(state)!.faces === lit.faces, state.needsRender]).toEqual([GREEN, true, true]);
    syncPaintFillPreview(state, spot, paint([box], { angle: 90 }));
    expect(drawn(state)!.count).toBe(12);
  });

  it("goes with the pointer, the tool and the body, and leaves nothing behind", () => {
    const box = body("box");
    const state = view([box]);
    const light = () => {
      syncPaintFillPreview(state, spot, paint([box]));
      expect(drawn(state)).not.toBeNull();
      state.needsRender = false;
    };
    for (const [at, given] of [[null, paint([box])], [spot, null], [{ x: 2, y: 2 }, paint([box])], [spot, paint([box], { shapeIds: ["other"] })], [spot, paint([])]] as const) {
      light();
      syncPaintFillPreview(state, at, given);
      expect(drawn(state)).toBeNull();
      expect(state.paintFillLayer!.children).toHaveLength(0);
      expect(state.needsRender).toBe(true);
    }
    syncPaintFillPreview(null, spot, paint([box]));
  });

  it("shows the line alone where a click would change nothing, for the eraser and the body's own colour too", () => {
    const bare = body("box");
    const red = { ...bare, paint: [normalizePaintStroke({ mode: "fill", color: RED, size: [20, 20, 20], point: [0, 20, 0], normal: [0, 1, 0], angle: 30 })!] };
    const tinted = (shape: WorkplaneShape, color: string | null) => {
      const state = view([shape]);
      syncPaintFillPreview(state, spot, paint([shape], { color }));
      return [drawn(state)!.tinted, drawn(state)!.color];
    };
    expect(tinted(red, RED)).toEqual([false, RED]);
    expect(tinted(red, GREEN)).toEqual([true, GREEN]);
    // The eraser shows the colour that comes back.
    expect(tinted(red, null)).toEqual([true, BLUE]);
    expect(tinted(bare, null)).toEqual([false, BLUE]);
    expect(tinted(bare, BLUE)).toEqual([false, BLUE]);
  });

  it("is cut with the body by the section view", () => {
    const box = body("box");
    const state = view([box]);
    syncPaintFillPreview(state, spot, paint([box]));
    const plane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
    applySectionClipping(state, plane);
    for (const { material } of [drawn(state)!.faces, drawn(state)!.border]) expect(material.clippingPlanes).toEqual([plane]);
    syncPaintFillPreview(state, spot, paint([box], { angle: 90 }));
    expect(drawn(state)!.faces.material.clippingPlanes).toEqual([plane]);
  });
});

describe("a fill dragged over several areas", () => {
  const paint = (shapes: WorkplaneShape[], more: Partial<PaintFillPreview> = {}): PaintFillPreview => ({ shapeIds: shapes.map((shape) => shape.id), color: RED, angle: 30, shapes, ...more });
  const lit = (state: ThreeState) => (state.paintFillDragLayer?.children.length ?? 0) / 2;
  /** Pressed at the first spot and dragged on to the others, `budget` milliseconds at a time. */
  function drag(state: ThreeState, given: PaintFillPreview, [from, ...way]: Array<[number, number]>, budget = Number.POSITIVE_INFINITY) {
    const pick = pickPaintFace(state, given.shapeIds, from[0], from[1])!;
    const made = startPaintFillDrag({ x: from[0], y: from[1] });
    lightPaintFillArea(state, made, given, pick);
    const samples: PaintBrushSample[] = [{ point: pick.point, normal: pick.normal, shapeId: pick.shapeId }];
    for (const [x, y] of way) movePaintFillDrag(made, { x, y });
    let rounds = 1;
    while (!followPaintFillDrag(state, made, given, samples, budget)) rounds += 1;
    return { made, samples, rounds };
  }
  // Seen from the front and above, the top of the box lies over its front face.
  const box = () => body("box");
  const fromTop = (shapes: WorkplaneShape[]) => view(shapes, [0, 20, 10], [0, 120, 110]);

  it("lights up each area it comes over once, and keeps it lit", () => {
    const shape = box();
    const state = fromTop([shape]);
    const { samples } = drag(state, paint([shape]), [[200, 180], [200, 225], [200, 180]]);
    expect(samples.map((sample) => [sample.normal.x, sample.normal.y, sample.normal.z].map((value) => Math.round(value) + 0))).toEqual([[0, 1, 0], [0, 0, 1]]);
    expect(lit(state)).toBe(2);
    expect(state.needsRender).toBe(true);
    clearPaintFillDrag(state);
    expect(lit(state)).toBe(0);
    clearPaintFillDrag(null);
  });

  it("does not fill the face beside it for a hand that shakes", () => {
    const made = startPaintFillDrag({ x: 100, y: 100 });
    expect(movePaintFillDrag(made, { x: 104, y: 100 })).toBe(false);
    expect(made.way).toEqual([]);
    expect(movePaintFillDrag(made, { x: 105, y: 100 })).toBe(true);
    // Once it is a drag, every place counts, the one it began at too.
    expect(movePaintFillDrag(made, { x: 101, y: 100 })).toBe(true);
    expect(made.way).toHaveLength(2);
  });

  it("jumps over no body between two places the pointer reported, and goes across the gaps", () => {
    const wall = [-24, -12, 0, 12, 24].map((x, index) => body("box", { id: `brick-${index}`, x, width: 6, depth: 6, height: 6 }));
    const state = view(wall, [0, 6, 0], [0, 120, 1]);
    const at = (x: number): [number, number] => {
      const spot = new THREE.Vector3(x, 6, 0).project(state.camera);
      return [(spot.x + 1) * 200, (1 - spot.y) * 200];
    };
    const { samples } = drag(state, paint(wall), [at(-24), at(24)]);
    // The outer bricks show a side of theirs as well, which is an area of its own.
    expect([...new Set(samples.map((sample) => sample.shapeId))]).toEqual(wall.map((shape) => shape.id));
    // A little of the way each frame, as on a large mesh: the same in the end.
    const slow = view(wall, [0, 6, 0], [0, 120, 1]);
    const parts = drag(slow, paint(wall), [at(-24), at(24)], 0);
    expect(parts.rounds).toBeGreaterThan(5);
    expect(parts.samples).toEqual(samples);
  });

  it("is cut with the body by the section view", () => {
    const shape = box();
    const state = fromTop([shape]);
    drag(state, paint([shape]), [[200, 180], [200, 225]]);
    const plane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
    applySectionClipping(state, plane);
    for (const child of state.paintFillDragLayer!.children) expect(((child as THREE.Mesh).material as THREE.Material).clippingPlanes).toEqual([plane]);
  });

  it("lays only the fills that change a colour", () => {
    const shape = box();
    const fill = (point: [number, number, number], normal: [number, number, number], color: string | undefined = RED) =>
      normalizePaintStroke({ mode: "fill", ...(color ? { color } : {}), size: [20, 20, 20], point, normal, angle: 30 })!;
    const top = fill([0, 20, 0], [0, 1, 0]);
    const topAgain = fill([5, 20, 5], [0, 1, 0]);
    const side = fill([10, 10, 0], [1, 0, 0]);
    const beside = fill([40, 10, 0], [1, 0, 0]);
    expect(fillStrokesThatPaint(shape, [top, null, topAgain, side, beside])).toEqual([top, side]);
    expect(fillStrokesThatPaint({ ...shape, paint: [top] }, [topAgain, side])).toEqual([side]);
    expect(fillStrokesThatPaint({ ...shape, paint: [top] }, [fill([0, 20, 0], [0, 1, 0], GREEN), topAgain])).toHaveLength(2);
    // The eraser takes off what is there.
    const rub = { ...topAgain, color: undefined };
    expect(fillStrokesThatPaint(shape, [rub])).toEqual([]);
    expect(fillStrokesThatPaint({ ...shape, paint: [top] }, [rub])).toEqual([rub]);
    expect(fillStrokesThatPaint(shape, [])).toEqual([]);
  });
});

describe("a colour picked off a body", () => {
  it("is the paint there, the body's own colour beside it, and none beside the body", () => {
    const box = body("box", { color: "#1C7ED6", paint: [normalizePaintStroke({ mode: "fill", color: RED, size: [20, 20, 20], point: [0, 20, 0], normal: [0, 1, 0], angle: 30 })!] });
    expect(pickShownColor(view([box]), 200, 200)).toBe(RED);
    expect(pickShownColor(view([box], [0, 10, 10], [0, 12, 120]), 200, 200)).toBe("#1c7ed6");
    expect(pickShownColor(view([box]), 3, 3)).toBeNull();
  });

  it("keeps every colour of the palette to the digit", () => {
    for (const color of ["#010203", "#7f8081", "#fffefd", "#d41721", "#0098c7"]) expect(pickShownColor(view([body("box", { color })]), 200, 200)).toBe(color);
  });

  it("is that of the part of a cut Multicolor group, and looks past a hole in front", async () => {
    const parts = [body("box", { id: "low", height: 10, color: GREEN }), body("box", { id: "high", height: 10, elevation: 10, color: RED }), body("cylinder", { id: "bore", hole: true, width: 4, depth: 4, size: 4, height: 30, x: 7, z: 7 })];
    const group = canonicalizeShape({ ...(await buildGroupedShapeFromSelection(parts, 100_000)).group!, multicolor: true });
    expect(pickShownColor(view([group]), 200, 200)).toBe(RED);
    expect(pickShownColor(view([group], [0, 5, 10], [0, 6, 120]), 200, 200)).toBe(GREEN);
    const lid = body("box", { id: "lid", hole: true, elevation: 25, height: 2, color: "#b8c2cc" });
    expect(pickShownColor(view([group, lid], [0, 26, 0]), 200, 200)).toBe(RED);
  });
});

describe("a colour replaced everywhere on a body", () => {
  const fill = (color: string | undefined, point: number[], normal: number[]) => normalizePaintStroke({ mode: "fill", ...(color ? { color } : {}), size: [20, 20, 20], point, normal, angle: 30 })!;
  const painted = (more: PaintStroke[] = []) => body("box", { paint: [
    fill(RED, [0, 20, 0], [0, 1, 0]), fill(GREEN, [0, 10, 10], [0, 0, 1]), fill(RED, [10, 10, 0], [1, 0, 0]),
    normalizePaintStroke({ mode: "circle", color: RED, size: [20, 20, 20], point: [0, 10, 10], normal: [0, 0, 1], diameter: 8 })!, ...more,
  ] });
  const colorsOf = (shape: WorkplaneShape) => paintedBodyMesh(shape)!.colors;

  it("lists what the body shows: its own colour, and no paint that lies under other paint", () => {
    expect(shownPaintColors(body("box"))).toEqual([BLUE]);
    expect(shownPaintColors(painted())).toEqual([BLUE, RED, GREEN]);
    // The green side painted over, circle and all: green is still among the strokes, not on the body.
    expect(shownPaintColors(painted([fill("#ffffff", [8, 2, 10], [0, 0, 1])]))).toEqual([BLUE, RED, "#ffffff"]);
    const all = normalizePaintStroke({ ...fill(GREEN, [0, 20, 0], [0, 1, 0]), angle: 90 })!;
    expect(shownPaintColors(body("box", { color: "#1C7ED6", paint: [all] }))).toEqual([GREEN]);
  });

  it("turns all its strokes and faces, leaves the others and the other bodies alone, and gives them back", () => {
    const box = painted();
    const other = { ...painted(), id: "other" };
    const [next, kept] = withPaintColorReplaced([box, other], [box.id], RED, "#ffd43b");
    expect(kept).toBe(other);
    expect(next.paint).toHaveLength(4);
    expect(next.paint!.map((stroke) => stroke.color)).toEqual(["#ffd43b", GREEN, "#ffd43b", "#ffd43b"]);
    expect(next.paint![1]).toBe(box.paint![1]);
    const expected = colorsOf(box).map((color) => (color === RED ? "#ffd43b" : color));
    expect(colorsOf(next)).toEqual(expected);
    // Known without laying the strokes again, and laid again it is the same.
    expect(paintedBodyMesh(next)!.faces).toBe(paintedBodyMesh(box)!.faces);
    clearPaintedMeshCache();
    expect(colorsOf(next)).toEqual(expected);
    expect(colorsOf(withPaintColorReplaced([next], [box.id], "#ffd43b", RED)[0])).toEqual(colorsOf(box));
  });

  it("turns the body's own colour, and paint into the body's own colour", () => {
    const box = painted();
    const [own] = withPaintColorReplaced([box], [box.id], BLUE, RED);
    expect([own.color, own.paint]).toEqual([RED, box.paint]);
    expect(shownPaintColors(own)).toEqual([RED, GREEN]);
    const [bare] = withPaintColorReplaced([body("cylinder")], ["fill-cylinder"], BLUE, RED);
    expect([bare.color, bare.paint]).toEqual([RED, undefined]);
    const [same] = withPaintColorReplaced([box], [box.id], RED, BLUE);
    expect(shownPaintColors(same)).toEqual([BLUE, GREEN]);
  });

  it("turns the colours of a body that cannot be laid just now: a text before its typeface is there", () => {
    const text = body("text", { paint: painted().paint });
    expect(() => paintedBodyMesh(text)).toThrow(/fonts/);
    const [next] = withPaintColorReplaced([text], [text.id], RED, "#ffd43b");
    expect(next.paint!.map((stroke) => stroke.color)).toEqual(["#ffd43b", GREEN, "#ffd43b", "#ffd43b"]);
    expect(shownPaintColors(next)).toEqual([BLUE, "#ffd43b", GREEN]);
  });

  it("lays the strokes again where filled gaps could tell the two colours apart", () => {
    const gaps = normalizePaintStroke({ mode: "gaps", size: [20, 20, 20], area: 60 })!;
    // The red circle on the green side, 50 mm², goes with the gaps; its colour counts as the side's once both are one.
    const box = painted([gaps]);
    for (const [from, to] of [[RED, GREEN], [GREEN, RED], [RED, "#ffd43b"]] as const) {
      const [next] = withPaintColorReplaced([box], [box.id], from, to);
      const shown = colorsOf(next).slice();
      clearPaintedMeshCache();
      expect(colorsOf(next)).toEqual(shown);
    }
  });
});
