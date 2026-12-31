import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { getShapeProperties } from "@/components/workplane/ShapeInspector";
import { boxFrameOpeningRadius, createBoxFrameGeometry, maxBoxFrameOpening, shapeBoxFrame } from "@/lib/boxFrame";
import { createBoxFrameWithEndsGeometry } from "@/lib/boxFrameEnds";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { mcpFootprintSizePatch } from "@/lib/mcpShapeSettings";
import { footprintFollowerPatch, scaleShapesByPercent } from "@/lib/scaleByPercent";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { selectionSizeFields } from "@/lib/selectionSizes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The even wall of a square tube (Discussion #3240): a Rounded box as a frame with the opening up at 0 may have a wall
 * thinner than its corners' rounding, and the opening's corners follow the outside at the wall's distance.
 */

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function tube(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "tube", name: "Rounded box", kind: "roundedBox", x: 0, z: 0, elevation: 0, size: 60, width: 60, depth: 60, height: 20, rotation: 0, color: "#e74c3c",
    boxFrame: true, boxFrameEven: true, cornerFillet: 10, topBottomFillet: 0, boxFrameX: 54, boxFrameY: 54, boxFrameZ: 0, roundedBoxQuality: 16, ...extra,
  } as WorkplaneShape;
}

function draw(shape: WorkplaneShape) {
  return createBoxFrameWithEndsGeometry(shape.width!, shape.height, shape.depth!, shapeBoxFrame(shape)!, shape.roundedBoxQuality);
}

function triangles(geometry: THREE.BufferGeometry) {
  const position = (geometry.index ? geometry.toNonIndexed() : geometry).getAttribute("position");
  return Array.from({ length: position.count / 3 }, (_, n) => [0, 1, 2].map((corner) => new THREE.Vector3().fromBufferAttribute(position, n * 3 + corner)));
}

const volume = (geometry: THREE.BufferGeometry) => triangles(geometry).reduce((sum, [a, b, c]) => sum + a.dot(b.clone().cross(c)) / 6, 0);

function openEdges(geometry: THREE.BufferGeometry) {
  const key = (point: THREE.Vector3) => point.toArray().map((value) => Math.round(value * 1000)).join(",");
  const edges = new Map<string, number>();
  for (const corners of triangles(geometry)) {
    corners.forEach((corner, index) => {
      const [from, to] = [key(corner), key(corners[(index + 1) % 3])];
      edges.set(`${from}|${to}`, (edges.get(`${from}|${to}`) ?? 0) + 1);
      edges.set(`${to}|${from}`, (edges.get(`${to}|${from}`) ?? 0) - 1);
    });
  }
  return [...edges.values()].filter((count) => count !== 0).length;
}

/** The thinnest and the thickest wall, measured from points on the opening's true outline to the outside's. */
function walls(shape: WorkplaneShape) {
  const frame = shapeBoxFrame(shape)!;
  const distance = (x: number, z: number) => {
    // How far a point inside is from the outside of the rounded outline.
    const corner = (z < 0 ? (x < 0 ? 0 : 1) : x > 0 ? 2 : 3);
    const radius = frame.radii?.[corner] ?? 0;
    const dx = Math.abs(x) - (shape.width! / 2 - radius);
    const dz = Math.abs(z) - (shape.depth! / 2 - radius);
    return dx > 0 && dz > 0 ? radius - Math.hypot(dx, dz) : radius - Math.max(dx, dz);
  };
  const found: number[] = [];
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sz], index) => {
    const radius = frame.innerRadii?.[index] ?? 0;
    for (let step = 0; step <= 40; step += 1) {
      const angle = (step / 40) * (Math.PI / 2);
      found.push(distance(sx * (frame.x / 2 - radius + radius * Math.cos(angle)), sz * (frame.y / 2 - radius + radius * Math.sin(angle))));
    }
  });
  return { thinnest: Math.min(...found), thickest: Math.max(...found) };
}

const area = (width: number, depth: number, radius: number) => width * depth - (4 - Math.PI) * radius * radius;

describe("even wall of a square tube", () => {
  it("lets the wall be thinner than the corners and rounds the opening by the outside less the wall", () => {
    expect(shapeBoxFrame(tube())).toMatchObject({ x: 54, y: 54, z: 0, radii: [10, 10, 10, 10], innerRadii: [7, 7, 7, 7] });
    const { thinnest, thickest } = walls(tube());
    expect(thinnest).toBeCloseTo(3);
    expect(thickest).toBeCloseTo(3);
  });

  it("leaves a design without it as it was: the wall at least the corner, the opening rounded like the outside", () => {
    for (const older of [undefined, false]) {
      expect(shapeBoxFrame(tube({ boxFrameEven: older }))).toMatchObject({ x: 40, y: 40, innerRadii: [10, 10, 10, 10] });
      expect(shapeBoxFrame(tube({ boxFrameEven: older, boxFrameX: undefined, boxFrameY: undefined }))).toMatchObject({ x: 40, y: 40 });
    }
  });

  it("does nothing while an opening goes through from the front or the side", () => {
    for (const boxFrameZ of [undefined, 0.5, 12]) {
      expect(shapeBoxFrame(tube({ boxFrameZ }))).toEqual(shapeBoxFrame(tube({ boxFrameZ, boxFrameEven: undefined })));
    }
  });

  it("does nothing without an opening from above: the solid body keeps its rounded corners", () => {
    for (const none of [{ boxFrameX: 0 }, { boxFrameY: 0 }, { boxFrameX: 0, boxFrameY: 0 }]) {
      const shape = tube(none);
      expect(shapeBoxFrame(shape)).toEqual(shapeBoxFrame({ ...shape, boxFrameEven: undefined }));
      expect(Math.abs(volume(draw(shape)) / (area(60, 60, 10) * 20) - 1)).toBeLessThan(0.002);
    }
  });

  it("still keeps the wall clear of a rounded top and bottom", () => {
    const shape = tube({ topBottomFillet: 4, boxFrameX: 60, boxFrameY: 60 });
    expect(boxFrameOpeningRadius(shape, "boxFrameX")).toBe(4);
    expect(shapeBoxFrame(shape)).toMatchObject({ x: 52, y: 52, innerRadii: [6, 6, 6, 6], ends: [4, 4] });
  });

  it("never gets thinner at a corner than along the sides", () => {
    const cases: Array<Partial<WorkplaneShape>> = [
      { boxFrameX: 56, boxFrameY: 44 },
      { boxFrameX: 30, boxFrameY: 56, cornerFillet: 30 },
      { boxFrameX: 59.8, boxFrameY: 59.8, cornerFillet: 30 },
      { cornerFillets: [0, 4, 12, 30] },
      { boxFrameInnerOwn: true, boxFrameInnerRadius: 0 },
      { boxFrameInnerOwn: true, boxFrameInnerRadius: 20 },
      { boxFrameInnerOwn: true, boxFrameInnerRadius: 0, boxFrameInnerEach: true, boxFrameInnerTop: 3 },
      { width: 100, depth: 24, cornerFillet: 12, boxFrameX: 98, boxFrameY: 10 },
    ];
    for (const extra of cases) {
      const shape = tube(extra);
      const frame = shapeBoxFrame(shape)!;
      expect(walls(shape).thinnest, JSON.stringify(extra)).toBeGreaterThanOrEqual(Math.min(shape.width! - frame.x, shape.depth! - frame.y) / 2 - 1e-6);
      const geometry = draw(shape);
      expect(openEdges(geometry), JSON.stringify(extra)).toBe(0);
      expect(volume(geometry), JSON.stringify(extra)).toBeGreaterThan(0);
    }
  });

  it("draws a closed tube of the right volume, each face turned outwards", () => {
    const shape = tube({ roundedBoxQuality: 16 });
    const geometry = createBoxFrameGeometry(60, 20, 60, shapeBoxFrame(shape)!, 16);
    const exact = (area(60, 60, 10) - area(54, 54, 7)) * 20;
    expect(openEdges(geometry)).toBe(0);
    expect(Math.abs(volume(geometry) - exact) / exact).toBeLessThan(0.002);
    const normal = geometry.getAttribute("normal");
    triangles(geometry).forEach(([a, b, c], n) => {
      const face = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      expect(face.dot(new THREE.Vector3().fromBufferAttribute(normal, n * 3))).toBeGreaterThan(0.9);
    });
  });

  it("draws the tube with a rounded top and bottom too, closed", () => {
    const shape = tube({ topBottomFillet: 2, bottomFillet: 1 });
    const geometry = draw(shape);
    expect(openEdges(geometry)).toBe(0);
    const flat = (area(60, 60, 10) - area(54, 54, 7)) * 20;
    expect(volume(geometry)).toBeLessThan(flat);
    expect(volume(geometry)).toBeGreaterThan(flat * 0.9);
  });

  it("keeps the wall even when one side is pulled, and lets it grow with the proportions", () => {
    const wallsAfter = (scaleX: number, scaleZ: number, extra: Partial<WorkplaneShape> = {}) => {
      const before = tube(extra);
      const after = { ...before, width: 60 * scaleX, depth: 60 * scaleZ, ...footprintFollowerPatch(before, scaleX, scaleZ) };
      const frame = shapeBoxFrame(after)!;
      return [(after.width - frame.x) / 2, (after.depth - frame.y) / 2].map((wall) => Math.round(wall * 1000) / 1000);
    };
    expect(wallsAfter(1.3, 1)).toEqual([3, 3]);
    expect(wallsAfter(1, 0.5)).toEqual([3, 3]);
    expect(wallsAfter(2, 2)).toEqual([6, 6]);
    expect(wallsAfter(0.5, 0.5)).toEqual([1.5, 1.5]);
    expect(wallsAfter(1.5, 1.2)).toEqual([3.6, 3.6]);
    expect(wallsAfter(1.5, 0.8)).toEqual([3, 3]);
    // Openings never typed keep the 2 mm bars; every other frame stretches as before.
    expect(wallsAfter(1.3, 1, { boxFrameX: undefined, boxFrameY: undefined })).toEqual([2, 2]);
    for (const other of [tube({ boxFrameEven: undefined }), tube({ boxFrameZ: 12 }), tube({ cornerFillet: 0 }), tube({ kind: "box" })]) {
      expect(footprintFollowerPatch(other, 1.3, 1)).toMatchObject({ boxFrameX: 54 * 1.3, boxFrameY: 54 });
    }
    // A side too narrow for its two walls keeps the smallest opening, without a jump on the way there.
    expect(footprintFollowerPatch(tube(), 6.2 / 60, 1).boxFrameX).toBeCloseTo(0.2);
    expect(footprintFollowerPatch(tube(), 6.05 / 60, 1).boxFrameX).toBeCloseTo(0.1);
  });

  it("keeps the wall when the tube is scaled", () => {
    const result = scaleShapesByPercent([tube()], 200, "together", () => 1000);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const scaled = { ...tube(), ...result.patches[0].patch };
    const frame = shapeBoxFrame(scaled)!;
    expect(frame.x).toBeCloseTo(108);
    expect(frame.innerRadii![0]).toBeCloseTo((frame.radii![0]) - 6);
  });
});

describe("even wall in the properties", () => {
  const rows = (shape: WorkplaneShape, changes: Array<Partial<WorkplaneShape>> = []) => getShapeProperties(shape, (patch) => { changes.push(patch as Partial<WorkplaneShape>); }, DEFAULT_WORKPLANE_WORKSPACE);
  const ids = (shape: WorkplaneShape) => rows(shape).map((row) => row.id);

  it("shows the switch only where it does something", () => {
    expect(ids(tube())).toContain("boxFrameEven");
    expect(ids(tube({ boxFrameEven: undefined }))).toContain("boxFrameEven");
    for (const extra of [{ boxFrameZ: 12 }, { cornerFillet: 0 }, { boxFrame: undefined }] as Array<Partial<WorkplaneShape>>) {
      expect(ids(tube(extra)), JSON.stringify(extra)).not.toContain("boxFrameEven");
    }
    expect(ids(tube({ kind: "box" }))).not.toContain("boxFrameEven");
  });

  it("can be switched on again where the corners alone leave no opening (review)", () => {
    for (const extra of [{ cornerFillet: 30 }, { width: 100, depth: 24, cornerFillet: 12, boxFrameX: 94, boxFrameY: 18 }] as Array<Partial<WorkplaneShape>>) {
      const off = tube({ ...extra, boxFrameEven: false });
      expect(Math.min(shapeBoxFrame(off)!.x, shapeBoxFrame(off)!.y)).toBe(0);
      const changes: Array<Partial<WorkplaneShape>> = [];
      (rows(off, changes).find((row) => row.id === "boxFrameEven") as { onChange: (value: boolean) => void }).onChange(true);
      const on = shapeBoxFrame({ ...off, ...changes[0] })!;
      expect(Math.min(on.x, on.y)).toBeGreaterThan(0);
    }
  });

  it("takes an opening back from 0 at once (review)", () => {
    for (const cornerFillet of [10, 30]) {
      for (const id of ["boxFrameX", "boxFrameY"] as const) {
        const changes: Array<Partial<WorkplaneShape>> = [];
        const row = rows(tube({ cornerFillet, [id]: 0 }), changes).find((entry) => entry.id === id) as { max: number; onChange: (value: number) => void };
        expect(row.max).toBeCloseTo(59.8);
        row.onChange(54);
        expect(changes[0][id]).toBe(54);
      }
    }
  });

  it("takes a typed size as it is, below the slider's start too, alone and for several bodies (review)", () => {
    const thick = tube({ boxFrameX: 24, boxFrameY: 24 });
    expect(rows(thick).find((entry) => entry.id === "width")).toMatchObject({ typedMin: 0.01 });
    const keeping = getShapeProperties(thick, () => undefined, DEFAULT_WORKPLANE_WORKSPACE, { keepProportions: true });
    expect(keeping.find((entry) => entry.id === "width")).toMatchObject({ min: 0.01 });
    // Walls that leave the slider no room do not stop it.
    expect(rows(tube({ width: 250, boxFrameX: 10 })).find((entry) => entry.id === "width")).toMatchObject({ min: 0.01 });
    const changes: Array<Partial<WorkplaneShape>> = [];
    const field = selectionSizeFields([rows(thick, changes), rows(tube({ boxFrame: undefined, width: 40, depth: 40 }), changes)]).find((entry) => entry.id === "width") as { min: number; typedMin: number; apply: (value: number) => void; applyPercent: (percent: number) => void };
    expect(field.min).toBeCloseTo(36.1);
    expect(field.typedMin).toBe(0.01);
    field.apply(20);
    expect(changes.map((change) => change.width)).toEqual([20, 20]);
    changes.length = 0;
    field.applyPercent(50);
    expect(changes.map((change) => change.width)).toEqual([30, 20]);
  });

  it("does not let the slider lose the wall (review)", () => {
    for (const [id, field] of [["width", "width"], ["length", "depth"]] as const) {
      const row = rows(tube()).find((entry) => entry.id === id) as { min: number };
      expect(row.min).toBeCloseTo(6.1);
      const narrow = { ...tube(), ...(field === "width" ? { width: row.min, ...footprintFollowerPatch(tube(), row.min / 60, 1) } : { depth: row.min, ...footprintFollowerPatch(tube(), 1, row.min / 60) }) };
      const back = { ...narrow, [field]: 60, ...(field === "width" ? footprintFollowerPatch(narrow, 60 / row.min, 1) : footprintFollowerPatch(narrow, 1, 60 / row.min)) };
      expect(back.boxFrameX).toBeCloseTo(54);
      expect(back.boxFrameY).toBeCloseTo(54);
    }
    expect(rows(tube({ boxFrameEven: undefined })).find((entry) => entry.id === "width")).toMatchObject({ min: 0.01 });
  });

  it("keeps the wall even when one MCP call makes the tube and resizes it (review)", () => {
    const made = { width: 80, boxFrameEven: true, boxFrameZ: 0 };
    expect(mcpFootprintSizePatch(tube({ boxFrameEven: undefined, boxFrameZ: 12 }), made, made).boxFrameX).toBeCloseTo(74);
    const rounded = { width: 80, cornerFillet: 10 };
    expect(mcpFootprintSizePatch(tube({ cornerFillet: 0 }), rounded, rounded).boxFrameX).toBeCloseTo(74);
    const off = { width: 80, boxFrameEven: false };
    expect(mcpFootprintSizePatch(tube(), off, off).boxFrameX).toBeCloseTo(72);
    const own = { width: 80, boxFrameX: 60 };
    expect(mcpFootprintSizePatch(tube(), own, own)).not.toHaveProperty("boxFrameX");
  });

  it("switches it on for a frame made now and remembers one switched off", () => {
    for (const [before, after] of [[undefined, true], [false, false], [true, true]] as const) {
      const changes: Array<Partial<WorkplaneShape>> = [];
      const row = rows(tube({ boxFrame: undefined, boxFrameEven: before }), changes).find((entry) => entry.id === "boxFrame") as { onChange: (value: boolean) => void };
      row.onChange(true);
      expect(changes).toEqual([{ boxFrame: true, boxFrameEven: after }]);
    }
  });

  it("keeps the wall when the width or the length is typed", () => {
    for (const [id, field, opening] of [["width", "width", "boxFrameX"], ["length", "depth", "boxFrameY"]] as const) {
      const changes: Array<Partial<WorkplaneShape>> = [];
      (rows(tube(), changes).find((row) => row.id === id) as { onChange: (value: number) => void }).onChange(80);
      expect(changes[0]).toMatchObject({ [field]: 80, [opening]: 74 });
      const older: Array<Partial<WorkplaneShape>> = [];
      (rows(tube({ boxFrameEven: undefined }), older).find((row) => row.id === id) as { onChange: (value: number) => void }).onChange(80);
      expect(older[0]).not.toHaveProperty(opening);
    }
  });

  it("lets the opening's slider go up to a thin wall and its own rounding no lower than the even one", () => {
    const own = rows(tube({ boxFrameInnerOwn: true, boxFrameInnerRadius: 1 }));
    expect(own.find((row) => row.id === "boxFrameX")).toMatchObject({ value: 54, max: maxBoxFrameOpening(60, 0) });
    expect(own.find((row) => row.id === "boxFrameInnerRadius")).toMatchObject({ value: 7, min: 7, max: 27 });
  });
});
