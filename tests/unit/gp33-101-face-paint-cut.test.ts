// @vitest-environment jsdom
import Module from "manifold-3d";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { loadedManifoldRuntime, rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { closeSeams } from "@/lib/meshSeams";
import type { PaintStroke } from "@/lib/paint";
import { clearPaintedMeshCache, paintBaseMesh, paintedBodyMesh, paintedWorldMesh, rebasePaintStrokes, withPaintFinished, withRebasedPaint } from "@/lib/paintMesh";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { paintFaceRuns } from "@/lib/slicerPaint";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Paint read from a file names whole faces of the mesh it came with. A body hollowed, rounded or resized gets a mesh with
 * larger triangles, and a patch smaller than one of them was lost or ran over half the side.
 */
const RED = "#ff0000", GREEN = "#00ff00";
type Point = [number, number, number];

beforeAll(async () => {
  const kernel = await Module();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});
beforeEach(() => clearPaintedMeshCache());

/** A body of its own mesh from triangles (standing on y = 0, about x = z = 0), with a colour for each. */
function meshBody(triangles: Point[][], colours: (string | null)[] = [], size: Point = [20, 20, 20], over: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const count = triangles.length;
  const byColour = new Map<string, number[]>();
  colours.forEach((colour, face) => { if (colour) (byColour.get(colour) ?? byColour.set(colour, []).get(colour)!).push(face); });
  return {
    ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "box")!, { x: 0, z: 0 }),
    id: "body", name: "Body", kind: "mesh", hole: false, color: "#3366cc", elevation: 0, width: size[0], height: size[1], depth: size[2], size: Math.max(size[0], size[2]),
    importedMesh: {
      positions: triangles.flat(2), normals: triangles.flatMap(([a, b, c]) => {
        const normal = new THREE.Triangle(new THREE.Vector3(...a), new THREE.Vector3(...b), new THREE.Vector3(...c)).getNormal(new THREE.Vector3()).toArray();
        return [...normal, ...normal, ...normal];
      }),
      baseWidth: size[0], baseHeight: size[1], baseDepth: size[2], triangleCount: count, sourceFormat: "json",
    },
    ...(byColour.size ? { paint: [...byColour].map(([color, faces]): PaintStroke => ({ mode: "faces", color, size, faces: paintFaceRuns(faces), faceCount: count })) } : {}),
    ...over,
  } as WorkplaneShape;
}

type Colouring = (x: number, z: number, side: string) => string | null;
/** A 20 mm box whose sides are grids over the lines `lines`, each cell in the colour at its middle. */
function gridBox(lines: number[], colour: Colouring = () => null) {
  const triangles: Point[][] = [];
  const colours: (string | null)[] = [];
  const sides: [string, (u: number, v: number) => Point][] = [
    ["top", (u, v) => [u, 20, -v]], ["bottom", (u, v) => [u, 0, v]],
    ["front", (u, v) => [u, v + 10, 10]], ["back", (u, v) => [-u, v + 10, -10]],
    ["right", (u, v) => [10, v + 10, -u]], ["left", (u, v) => [-10, v + 10, u]],
  ];
  for (const [side, at] of sides) {
    for (let i = 0; i + 1 < lines.length; i += 1) for (let j = 0; j + 1 < lines.length; j += 1) {
      const [u, w, v, t] = [lines[i], lines[i + 1], lines[j], lines[j + 1]];
      triangles.push([at(u, v), at(w, v), at(w, t)], [at(u, v), at(w, t), at(u, t)]);
      const own = colour((u + w) / 2, (v + t) / 2, side);
      colours.push(own, own);
    }
  }
  return { triangles, colours };
}
const plain = (over: Partial<WorkplaneShape> = {}) => meshBody(gridBox([-10, 10]).triangles, [], [20, 20, 20], over);
const painted = (lines: number[], colour: Colouring, over: Partial<WorkplaneShape> = {}) => {
  const { triangles, colours } = gridBox(lines, colour);
  return meshBody(triangles, colours, [20, 20, 20], over);
};
const patch: Colouring = (x, z, side) => (side === "top" && Math.abs(x) < 2 && Math.abs(z) < 2 ? RED : null);

/** The area and the box of each colour in the world, and whether the painted mesh is closed. */
function look(shape: WorkplaneShape) {
  clearPaintedMeshCache();
  const world = paintedWorldMesh(shape);
  if (!world) return { colours: {} as Record<string, { area: number; box: number[] }>, closed: true, faces: 0 };
  const colours: Record<string, { area: number; box: number[] }> = {};
  const triangle = new THREE.Triangle();
  world.mesh.faces.forEach(([a, b, c], face) => {
    triangle.set(...([a, b, c].map((corner) => new THREE.Vector3(...world.mesh.vertices[corner])) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]));
    const entry = (colours[world.faceColors[face]] ??= { area: 0, box: [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity] });
    entry.area += triangle.getArea();
    for (const point of [triangle.a, triangle.b, triangle.c]) point.toArray().forEach((value, axis) => {
      entry.box[axis] = Math.min(entry.box[axis], value);
      entry.box[axis + 3] = Math.max(entry.box[axis + 3], value);
    });
  });
  return { colours, closed: closeSeams(world.mesh.vertices.flat(), world.mesh.faces.flat(), 1e-6).closed, faces: world.mesh.faces.length };
}
const near = (values: number[], wanted: number[], digits = 3) => values.forEach((value, index) => expect(value).toBeCloseTo(wanted[index], digits));

/** A body turned about its axis from a profile of [radius, height], in `sides` sides. */
function turnedBody(profile: [number, number][], sides: number, colour: (middle: THREE.Vector3) => string | null) {
  const at = (index: number, [radius, y]: [number, number]): Point => [radius * Math.cos((index * 2 * Math.PI) / sides), y, -radius * Math.sin((index * 2 * Math.PI) / sides)];
  const triangles: Point[][] = [];
  for (let index = 0; index < sides; index += 1) {
    for (let step = 0; step + 1 < profile.length; step += 1) {
      const [low, high] = [profile[step], profile[step + 1]];
      if (low[0] > 0) triangles.push([at(index, low), at(index + 1, low), at(high[0] > 0 ? index + 1 : index, high)]);
      if (high[0] > 0) triangles.push([at(index, low), at(index + 1, high), at(index, high)]);
    }
  }
  const middle = new THREE.Vector3();
  const colours = triangles.map(([a, b, c]) => colour(new THREE.Triangle(new THREE.Vector3(...a), new THREE.Vector3(...b), new THREE.Vector3(...c)).getMidpoint(middle)));
  return meshBody(triangles, colours);
}
const onSide = (middle: THREE.Vector3) => (middle.y > 0.001 && middle.y < 19.999 ? RED : null);
const cylinder = (sides: number) => turnedBody([[0, 0], [10, 0], [10, 20], [0, 20]], sides, onSide);
const cone = (sides: number) => turnedBody([[0, 0], [10, 0], [6, 20], [0, 20]], sides, onSide);
const ball = (sides: number) => turnedBody(Array.from({ length: sides / 2 + 1 }, (_, step): [number, number] => [step % (sides / 2) ? 10 * Math.sin((2 * Math.PI * step) / sides) : 0, 10 - 10 * Math.cos((2 * Math.PI * step) / sides)]), sides, (middle) => (middle.y > 10 ? RED : null));

describe("paint per face on a mesh built coarser", () => {
  it("keeps a small patch in the middle of a side of two triangles, where it was and as large", () => {
    const made = withRebasedPaint(painted([-10, -2, 2, 10], patch), plain());
    const { colours, closed } = look(made);
    expect(colours[RED].area).toBeCloseTo(16, 3);
    near(colours[RED].box, [-2, 20, -2, 2, 20, 2]);
    expect(closed).toBe(true);
    expect(made.importedMesh!.triangleCount).toBe(made.importedMesh!.positions.length / 9);
    expect(made.importedMesh!.normals!.length).toBe(made.importedMesh!.positions.length);
    // Normals of the flat side go on over its pieces.
    for (let corner = 0; corner < made.importedMesh!.positions.length; corner += 3) expect(Math.hypot(...made.importedMesh!.normals!.slice(corner, corner + 3))).toBeCloseTo(1, 6);
    expect(paintedBodyMesh(made)!.skipped).toBe(0);
  });

  it("does not let a patch at a corner run over half the side", () => {
    const { colours, closed } = look(withRebasedPaint(painted([-10, 1, 10], (x, z, side) => (side === "top" && x > 1 && z > 1 ? RED : null)), plain()));
    expect(colours[RED].area).toBeCloseTo(81, 3);
    expect(closed).toBe(true);
  });

  it("keeps colours beside each other, a hole in one and a patch over an edge of the body", () => {
    const colour: Colouring = (x, z, side) => {
      if (side === "top") return Math.abs(x) < 2 && Math.abs(z) < 2 ? null : Math.max(Math.abs(x), Math.abs(z)) < 5 ? (x < 0 ? RED : GREEN) : null;
      return side === "front" && Math.abs(x) < 2 && z > 5 ? RED : null;
    };
    const lines = [-10, -5, -2, 0, 2, 5, 10];
    const { colours, closed } = look(withRebasedPaint(painted(lines, colour), plain()));
    expect(colours[RED].area).toBeCloseTo(42 + 20, 3);
    expect(colours[GREEN].area).toBeCloseTo(42, 3);
    expect(closed).toBe(true);
  });

  it("keeps a patch that touches the line between two triangles with two corners", () => {
    const steps: Colouring = (x, z, side) => (side === "top" && x > 0 && x < 8 && (z > 0 ? z < 4 : x > 4 && z > -4) ? RED : null);
    for (const [width, depth] of [[20, 20], [23.7, 17.3], [14.142, 31.7], [40.1, 20.3]]) {
      const made = look(withRebasedPaint(painted([-10, -4, 0, 4, 8, 10], steps, { width, depth }), plain({ width, depth })));
      expect(made.colours[RED].area).toBeCloseTo(48 * (width / 20) * (depth / 20), 2);
      expect(made.closed).toBe(true);
    }
  });

  it("does not depend on how small the old triangles were", () => {
    const few = withRebasedPaint(painted([-10, -2, 2, 10], patch), plain());
    const fine = withRebasedPaint(painted(Array.from({ length: 101 }, (_, index) => -10 + index / 5), patch), plain());
    expect(fine.importedMesh!.triangleCount).toBe(few.importedMesh!.triangleCount);
    expect(look(fine).colours[RED].area).toBeCloseTo(16, 3);
  });

  it("leaves a mesh alone that has the edges already, and one the paint fills whole sides of", () => {
    const source = painted([-10, -2, 2, 10], patch);
    const same = { ...source, id: "same", paint: undefined };
    const back = withRebasedPaint(source, same);
    expect(back.importedMesh).toBe(same.importedMesh);
    expect(back.paint).toEqual(source.paint);
    const target = plain();
    const whole = withRebasedPaint(painted([-10, 0, 10], (_x, _z, side) => (side === "top" ? RED : null)), target);
    expect(whole.importedMesh).toBe(target.importedMesh);
    expect(look(whole).colours[RED].area).toBeCloseTo(400, 6);
    // Once cut, built anew over and over, it is not cut again.
    const once = withRebasedPaint(source, plain());
    const twice = withRebasedPaint(once, { ...once, paint: undefined });
    expect(twice.importedMesh).toBe(once.importedMesh);
    expect(twice.paint).toEqual(once.paint);
  });

  it("makes no cut for a border a hair beside an edge of the new mesh", () => {
    const source = painted([-10, -9.99, 10], (_x, _z, side) => (side === "top" ? RED : null));
    const strip = painted([-10, -9.99, 10], (x, _z, side) => (side === "top" && x > -9.99 ? RED : null));
    const target = plain();
    expect(withRebasedPaint(source, target).importedMesh).toBe(target.importedMesh);
    expect(withRebasedPaint(strip, target).importedMesh).toBe(target.importedMesh);
    expect(look(withRebasedPaint(strip, target)).colours[RED].area).toBeCloseTo(400, 6);
  });

  it("follows a body stretched, turned, mirrored and moved", () => {
    const pose = { x: 7, z: -3, elevation: 4, rotation: 30, rotationX: 20, rotationZ: -50 };
    const source = painted([-10, -2, 2, 10], patch, { ...pose, width: 40, depth: 10, height: 30, mirrorX: true });
    // The body built anew has the turn, the mirror and the size in its mesh.
    const world = paintedWorldMesh(source)!.mesh;
    const wide = plain({ ...pose, width: 40, depth: 10, height: 30, mirrorX: true });
    const flat = paintedWorldMesh({ ...wide, paint: [{ mode: "faces", color: RED, size: [40, 30, 10], faces: [0, 1], faceCount: 12 }] })!.mesh;
    const box = new THREE.Box3().setFromPoints(flat.vertices.map((entry) => new THREE.Vector3(...entry)));
    const [middle, size] = [box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3())];
    const target = meshBody(flat.faces.map((face) => face.map((corner): Point => {
      const [x, y, z] = flat.vertices[corner];
      return [x - middle.x, y - box.min.y, z - middle.z];
    })), [], [size.x, size.y, size.z], { x: middle.x, z: middle.z, elevation: box.min.y });
    const { colours, closed } = look(withRebasedPaint(source, target));
    expect(colours[RED].area).toBeCloseTo(8 * 2, 3);
    expect(closed).toBe(true);
    const wanted = look(source).colours[RED].box;
    near(colours[RED].box, wanted);
    expect(world.faces.length).toBe(108);
  });

  it("keeps the numbers of a mesh kept at another size than the body has", () => {
    const target = plain();
    target.importedMesh = { ...target.importedMesh!, positions: target.importedMesh!.positions.map((value) => value / 2), baseWidth: 10, baseHeight: 10, baseDepth: 10 };
    const made = withRebasedPaint(painted([-10, -2, 2, 10], patch), target);
    expect(made.importedMesh!.positions.reduce((most, value) => Math.max(most, value), 0)).toBeCloseTo(10, 9);
    expect(look(made).colours[RED].area).toBeCloseTo(16, 3);
    // Resized afterwards, the patch is stretched with the body.
    expect(look({ ...made, width: 40, size: 40 }).colours[RED].area).toBeCloseTo(32, 3);
  });

  it("paints no surface that is new: a floor below, a side the body did not have", () => {
    // The top 1 mm lower: nothing of it lies where the paint was.
    const { triangles } = gridBox([-10, 10]);
    const low = meshBody(triangles.map((face) => face.map(([x, y, z]): Point => [x, Math.min(y, 19), z])), [], [20, 19, 20]);
    const made = withRebasedPaint(painted([-10, -2, 2, 10], patch), low);
    expect(made.paint).toEqual([]);
    expect(made.importedMesh).toBe(low.importedMesh);
  });

  it("keeps a patch on a round wall whose facets were laid anew", () => {
    const round = (sides: number, rows: number[], shift = 0, colour?: (angle: number, y: number) => string | null) => {
      const triangles: Point[][] = [];
      const colours: (string | null)[] = [];
      const at = (index: number, y: number): Point => {
        const angle = ((index + shift) / sides) * Math.PI * 2;
        return [Math.cos(angle) * 10, y, Math.sin(angle) * 10];
      };
      for (let index = 0; index < sides; index += 1) {
        for (let row = 0; row + 1 < rows.length; row += 1) {
          const own = colour?.(((index + 0.5) / sides) * 360, (rows[row] + rows[row + 1]) / 2) ?? null;
          triangles.push([at(index, rows[row]), at(index, rows[row + 1]), at(index + 1, rows[row + 1])], [at(index, rows[row]), at(index + 1, rows[row + 1]), at(index + 1, rows[row])]);
          colours.push(own, own);
        }
        triangles.push([[0, 20, 0], at(index + 1, 20), at(index, 20)], [[0, 0, 0], at(index, 0), at(index + 1, 0)]);
        colours.push(null, null);
      }
      return { triangles, colours };
    };
    // A sixth of the wall, 6 mm high, on 36 facets; the new wall has 64 beginning elsewhere.
    const old = round(36, [0, 7, 13, 20], 0, (angle, y) => (angle > 30 && angle < 90 && y > 7 && y < 13 ? RED : null));
    const wall = round(64, [0, 20], 0.3);
    const made = withRebasedPaint(meshBody(old.triangles, old.colours), meshBody(wall.triangles, [], [20, 20, 20], { cadBrep: "exact" }));
    const { colours, closed } = look(made);
    expect(closed).toBe(true);
    expect(colours[RED].area).toBeGreaterThan(62.8 * 0.98);
    expect(colours[RED].area).toBeLessThan(62.8 * 1.02);
    near([colours[RED].box[1], colours[RED].box[4]], [7, 13], 2);
  });

  it("goes over in whole faces where the new mesh is open", () => {
    const { triangles } = gridBox([-10, 10]);
    const open = meshBody(triangles.slice(0, -1));
    expect(withRebasedPaint(painted([-10, -2, 2, 10], patch), open).importedMesh).toBe(open.importedMesh);
  });

  it("is saved with the design and comes back the same", async () => {
    const made = withRebasedPaint(painted([-10, -2, 2, 10], patch), plain());
    const [body] = (await importLylProject(await exportLylProject({
      projectId: "project", projectName: "Painted", createdAt: 1, modifiedAt: 2, shapes: [made], history: [editorHistoryEntry([made], [])], historyIndex: 0,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    }))).shapes;
    expect(look(body)).toEqual(look(made));
  });

  /** Every side in `cells` by `cells` squares of two colours by turns, on a body of twelve triangles. */
  const chequered = (cells: number) => {
    const lines = Array.from({ length: cells + 1 }, (_, index) => -10 + (index * 20) / cells);
    const at = (value: number) => Math.floor(((value + 10) * cells) / 20);
    return painted(lines, (x, z) => ((at(x) + at(z)) % 2 ? RED : GREEN));
  };

  it("leaves whole triangles, as before, where a cut would take too long", () => {
    const body = chequered(80);
    const target = plain();
    const made = withRebasedPaint(body, target);
    expect(made.importedMesh).toBe(target.importedMesh);
    expect(made.paint).toEqual(rebasePaintStrokes(body.paint!, body, target));
    expect(look(made).closed).toBe(true);
  });

  it("puts a longer cut off for a preview, and makes it when the preview is applied", () => {
    const body = chequered(24);
    const target = plain();
    const preview = withRebasedPaint(body, target, true);
    expect(preview.importedMesh).toBe(target.importedMesh);
    expect(preview.paint).toEqual(rebasePaintStrokes(body.paint!, body, target));
    const { colours, closed } = look(withPaintFinished(body, { ...preview, name: "Applied" }));
    expect(colours[RED].area).toBeCloseTo(1200, 1);
    expect(colours[GREEN].area).toBeCloseTo(1200, 1);
    expect(closed).toBe(true);
    // One that is quick is cut in the preview already, and stays as it is.
    const quick = withRebasedPaint(painted([-10, -2, 2, 10], patch), plain(), true);
    expect(look(quick).colours[RED].area).toBeCloseTo(16, 3);
    expect(withPaintFinished(painted([-10, -2, 2, 10], patch), quick)).toBe(quick);
    // The edge tool makes its previews so, and finishes the one it applies.
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    expect(editor).toContain("message.brep, message.deflection, true) : null");
    expect(editor).toContain("...withPaintFinished(base, edgeModifier.preview),");
    expect(editor).toContain("...withPaintFinished(sourceParts[owner] ?? sourceParts[0], component.shape),");
  });

  it.each([["cylinder", cylinder], ["cone", cone], ["ball", ball]] as const)("keeps all the paint of a %s that got more or fewer sides from the kernel", (_, body) => {
    for (const sides of [24, 48, 96]) {
      for (const other of [24, 48, 96]) {
        const target = body(other);
        const { colours, closed } = look(withRebasedPaint(body(sides), { ...target, paint: undefined, cadBrep: "exact" } as WorkplaneShape));
        expect(colours[RED].area / look(target).colours[RED].area).toBeCloseTo(1, 4);
        expect(closed).toBe(true);
      }
    }
  });

  it("does not cut every narrow patch with every wide one", () => {
    // 1,024 patches of 0.3 mm on the top of the box and as many of 0.015 mm, too narrow to keep.
    const triangles: Point[][] = [];
    const colours: (string | null)[] = [];
    const square = (u: number, v: number, size: number, colour: string) => {
      const at = (x: number, z: number): Point => [x, 20, -z];
      triangles.push([at(u, v), at(u + size, v), at(u + size, v + size)], [at(u, v), at(u + size, v + size), at(u, v + size)]);
      colours.push(colour, colour);
    };
    for (let i = 0; i < 32; i += 1) {
      for (let j = 0; j < 32; j += 1) {
        square(-9.875 + i * 0.625, -9.875 + j * 0.625, 0.3, RED);
        square(-9.47 + i * 0.625, -9.47 + j * 0.625, 0.015, GREEN);
      }
    }
    // Counted, not timed: the calls to Manifold are what took ten times as long as reckoned.
    const sample = loadedManifoldRuntime()!.CrossSection.square(1);
    let methods: { intersect: unknown } = sample;
    while (!Object.hasOwn(methods, "intersect")) methods = Object.getPrototypeOf(methods);
    const intersect = vi.spyOn(methods as { intersect: () => unknown }, "intersect");
    sample.intersect(sample).delete();
    expect(intersect).toHaveBeenCalledTimes(1);
    const { colours: kept, closed } = look(withRebasedPaint(meshBody(triangles, colours), plain()));
    const calls = intersect.mock.calls.length;
    intersect.mockRestore();
    sample.delete();
    expect(calls).toBeLessThan(100);
    expect(kept[RED].area).toBeCloseTo(1024 * 0.09, 2);
    expect(kept[GREEN]).toBeUndefined();
    expect(closed).toBe(true);
  });

  it.each([["along", 0, 480, 9.8], ["across", 90, 480, 9.8], ["aslant", 45, 330, 6.8]] as const)("takes no longer for long stripes %s the triangle", (_, degrees, count, half) => {
    // Stripes of 0.025 mm with one of 0.015 mm, too narrow to keep, between each two: all of it one red patch.
    const turn = THREE.MathUtils.degToRad(degrees);
    const triangles: Point[][] = [];
    const colours: string[] = [];
    const stripe = (low: number, high: number, colour: string) => {
      const [a, b, c, d] = ([[-half, low], [half, low], [half, high], [-half, high]] as const)
        .map(([x, y]): Point => [x * Math.cos(turn) - y * Math.sin(turn), 20, -(x * Math.sin(turn) + y * Math.cos(turn))]);
      triangles.push([a, b, c], [a, c, d]);
      colours.push(colour, colour);
    };
    for (let index = 0; index < count; index += 1) {
      const low = (index - count / 2) * 0.04;
      stripe(low, low + 0.025, RED);
      stripe(low + 0.025, low + 0.04, GREEN);
    }
    const body = meshBody(triangles, colours);
    // Counted, not timed: the cut looks at the clock once in 256 steps, however long a step takes.
    const clock = vi.spyOn(performance, "now").mockReturnValue(0);
    const made = withRebasedPaint(body, plain());
    const steps = clock.mock.calls.length * 256;
    clock.mockRestore();
    expect(steps).toBeGreaterThan(count);
    expect(steps).toBeLessThan(count * 12000);
    const { colours: kept, closed } = look(made);
    expect(Math.abs(kept[RED].area - 2 * half * count * 0.04)).toBeLessThan(0.5);
    expect(kept[GREEN]).toBeUndefined();
    expect(closed).toBe(true);
  });

  it("stops by the clock wherever it is, and leaves whole triangles then", () => {
    const body = chequered(8);
    const target = plain();
    const whole = rebasePaintStrokes(body.paint!, body, target);
    let stopped = 0;
    let made = target;
    // The time runs out at the first look at the clock, then at a later one each time, until it is through.
    for (let looks = 1; made.importedMesh === target.importedMesh && looks < 100000; looks = Math.ceil(looks * 1.2)) {
      let left = looks;
      const clock = vi.spyOn(performance, "now").mockImplementation(() => ((left -= 1) >= 0 ? 0 : 1e6));
      try {
        made = withRebasedPaint(body, target);
      } finally {
        clock.mockRestore();
      }
      if (made.importedMesh !== target.importedMesh) continue;
      stopped += 1;
      expect(made.paint).toEqual(whole);
    }
    expect(stopped).toBeGreaterThan(10);
    expect(look(made).colours[RED].area).toBeCloseTo(1200, 1);
    expect(look(made).closed).toBe(true);
    // A preview stopped so is cut when it is applied.
    let first = true;
    const clock = vi.spyOn(performance, "now").mockImplementation(() => (first ? ((first = false), 0) : 1e6));
    const preview = withRebasedPaint(body, target, true);
    clock.mockRestore();
    expect(preview.importedMesh).toBe(target.importedMesh);
    expect(look(withPaintFinished(body, preview)).colours[RED].area).toBeCloseTo(1200, 1);
  });

  it("keeps the paint of a coarse, flat cone whose new facets lie between the old ones", () => {
    const flatCone = (sides: number, shift: number) => {
      const at = (index: number, radius: number, y: number): Point => [radius * Math.cos(((index + shift) * 2 * Math.PI) / sides), y, -radius * Math.sin(((index + shift) * 2 * Math.PI) / sides)];
      const triangles = Array.from({ length: sides }, (_, i): Point[][] => [
        [at(i, 7.5, 0), at(i + 1, 7.5, 0), at(i + 1, 2.5, 5)], [at(i, 7.5, 0), at(i + 1, 2.5, 5), at(i, 2.5, 5)],
        [[0, 0, 0], at(i + 1, 7.5, 0), at(i, 7.5, 0)], [[0, 5, 0], at(i, 2.5, 5), at(i + 1, 2.5, 5)],
      ]).flat();
      return meshBody(triangles, triangles.map((_, index) => (index % 4 < 2 ? RED : null)), [15, 5, 15]);
    };
    for (const [sides, other] of [[12, 24], [12, 36]]) {
      for (const shift of [0, 0.25, 0.5, 0.75]) {
        const target = flatCone(other, shift);
        const { colours } = look(withRebasedPaint(flatCone(sides, 0), { ...target, paint: undefined, cadBrep: "exact" } as WorkplaneShape));
        // A line of up to 0.1 mm at the rim lies beyond the old one.
        expect(colours[RED].area / look(target).colours[RED].area).toBeGreaterThan(0.975);
      }
    }
  });
});
