import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { meshExportFileInColors } from "@/components/workplane/groupColorsAsPaint";
import { mergedGroupBody } from "@/components/workplane/mergeGroup";
import { buildPartColoredMeshGeometry, partColorInput } from "@/components/workplane/viewportShapeObjects";
import { buildGroupDisplayMesh, buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { partColorFaces, type PartColorSource } from "@/lib/partColorFaces";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as any }));
const written = vi.hoisted(() => ({ bodies: [] as Array<{ vertices: number[][]; faces: number[][]; color?: string; faceColors?: string[] }> }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => kernel.runtime,
}));
vi.mock("@/lib/threemfExport", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/threemfExport")>();
  return {
    ...original,
    exportMeshesTo3mfAsync: async (...args: Parameters<typeof original.exportMeshesTo3mfAsync>) => {
      written.bodies = args[0] as unknown as typeof written.bodies;
      return original.exportMeshesTo3mfAsync(...args);
    },
  };
});
beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  kernel.runtime = runtime;
  rememberManifoldRuntime(runtime);
});

const RED = "#d41721";
const LIGHT = "#f2caa0";
const BLUE = "#5b5ce2";

const shape = (id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id, name: id, kind: "box", color: RED, x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, rotationX: 0, rotationZ: 0, locked: false, hidden: false, ...extra,
});
const grouped = async (...parts: WorkplaneShape[]) => ({ ...(await buildGroupedShapeFromSelection(parts, 250_000)).group!, multicolor: true });
/** Grouped and made one body by right-click, Merge into one body. */
const merged = async (...parts: WorkplaneShape[]) => (await mergedGroupBody((await buildGroupedShapeFromSelection(parts, 250_000)).group!))!;
/** Boards of a wall laid on each other, in turn in each of the colours. */
const boards = (count: number, colors: string[], extra: Partial<WorkplaneShape> = {}) =>
  Array.from({ length: count }, (_, index) => shape(`board-${index}`, { color: colors[index % colors.length], width: 40, depth: 4, height: 5, elevation: index * 5, ...extra }));
const hex = (r: number, g: number, b: number) => `#${new THREE.Color(r, g, b).getHexString()}`;

/** Whether a point lies in a closed mesh, by a ray in a direction of its own. */
function insideOf(mesh: MeshData) {
  const positions = Float32Array.from(mesh.faces.flatMap((face) => face.flatMap((corner) => mesh.vertices[corner])));
  const probe = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(positions, 3)), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const raycaster = new THREE.Raycaster();
  const direction = new THREE.Vector3(0.31, 0.87, 0.38).normalize();
  return (point: THREE.Vector3) => {
    raycaster.set(point, direction);
    return raycaster.intersectObject(probe, false).length % 2 === 1;
  };
}

/**
 * How much of a surface (mm²) is not in the colour of the part just below it, the first in the list where several are.
 * `corners` are three a triangle, in the frame of the group's parts.
 */
function wrongArea(corners: THREE.Vector3[], colorOf: (triangle: number) => string, parts: WorkplaneShape[]) {
  const owners = parts.filter((part) => !part.hole).map((part) => ({ color: part.color, holds: insideOf(meshForShape(part)) }));
  const [normal, edge, point] = [0, 1, 2].map(() => new THREE.Vector3());
  let wrong = 0;
  for (let triangle = 0; triangle * 3 < corners.length; triangle += 1) {
    const [a, b, c] = corners.slice(triangle * 3, triangle * 3 + 3);
    normal.subVectors(b, a).cross(edge.subVectors(c, a));
    const area = normal.length() / 2;
    if (area < 1e-3) continue;
    normal.normalize();
    const grid = area > 2 ? 8 : 2;
    let [asked, missed] = [0, 0];
    for (let i = 0; i <= grid; i += 1) {
      for (let j = 0; j <= grid - i; j += 1) {
        const [u, v] = [(i + 1 / 3) / (grid + 1), (j + 1 / 3) / (grid + 1)];
        point.copy(a).multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v).addScaledVector(normal, -0.01);
        const owner = owners.find(({ holds }) => holds(point));
        if (!owner) continue;
        asked += 1;
        if (owner.color !== colorOf(triangle)) missed += 1;
      }
    }
    if (asked) wrong += (area * missed) / asked;
  }
  return wrong;
}

/** The coloured mesh the view draws of a group, and how much of it has a wrong colour. */
function drawn(group: WorkplaneShape) {
  const geometry = buildPartColoredMeshGeometry(group.importedMesh!, group.groupedShapes!)!;
  const position = geometry.getAttribute("position");
  const color = geometry.getAttribute("color");
  let lowest = Infinity;
  for (let index = 1; index < group.importedMesh!.positions.length; index += 3) lowest = Math.min(lowest, group.importedMesh!.positions[index]);
  const corners = Array.from({ length: position.count }, (_, index) => new THREE.Vector3(position.getX(index), position.getY(index) + lowest, position.getZ(index)));
  const colorOf = (triangle: number) => hex(color.getX(triangle * 3), color.getY(triangle * 3), color.getZ(triangle * 3));
  return { corners, colorOf, divided: geometry.userData.splitTriangleCount as number | undefined, wrong: wrongArea(corners, colorOf, group.groupedShapes!) };
}

/** The wall of Tournesol01's report on PR #2758: red boards merged into one body, light ones into another, two openings into a third. */
async function reportedWall() {
  const red = await merged(...[1, 3, 5].map((at) => shape(`red-${at}`, { width: 35, depth: 3, height: 5, elevation: at * 5 })));
  const light = await merged(...[0, 2, 4, 6].map((at) => shape(`light-${at}`, { color: LIGHT, width: 29, depth: 3, height: 5, elevation: at * 5 })));
  const openings = await merged(shape("window", { hole: true, width: 23, depth: 5, height: 18, elevation: 6 }), shape("notch", { hole: true, width: 25, depth: 5, height: 2, elevation: 24 }));
  const chimney = shape("chimney", { color: BLUE, width: 13, depth: 3, height: 3, elevation: 35 });
  return grouped(chimney, red, light, openings);
}

describe("the walls of an opening through parts of several colours (Tournesol01 on PR #2758)", () => {
  it("have the colour of the body they run through, not two triangles in one colour each", async () => {
    const group = await reportedWall();
    const { corners, colorOf, wrong } = drawn(group);
    expect(wrong).toBeLessThan(0.01);
    // Both colours stand in the sides of the window, each on its boards' height.
    const heights = new Map<string, number>();
    for (let triangle = 0; triangle * 3 < corners.length; triangle += 1) {
      const [a, b, c] = corners.slice(triangle * 3, triangle * 3 + 3);
      if (![a, b, c].every((corner) => Math.abs(corner.x - a.x) < 1e-3 && Math.abs(Math.abs(corner.x) - 11.5) < 0.05)) continue;
      heights.set(colorOf(triangle), (heights.get(colorOf(triangle)) ?? 0) + new THREE.Triangle(a, b, c).getArea() / 3 / 2);
    }
    // From 6 to 24 mm: red from 6 to 10 and 15 to 20, light from 10 to 15 and 20 to 24.
    expect(heights.get(RED)).toBeCloseTo(9, 1);
    expect(heights.get(LIGHT)).toBeCloseTo(9, 1);
  });

  it("go into a 3MF like that, in a body that stays closed", async () => {
    const group = { ...(await reportedWall()), x: 0, z: 0 };
    await meshExportFileInColors([group], "3mf", "wall");
    expect(written.bodies).toHaveLength(1);
    const [body] = written.bodies;
    const corners = body.faces.flatMap((face) => face.map((corner) => new THREE.Vector3(...(body.vertices[corner] as [number, number, number]))));
    expect(wrongArea(corners, (triangle) => (body.faceColors?.[triangle] ?? body.color!).toLowerCase(), group.groupedShapes!)).toBeLessThan(0.01);
    const uses = new Map<string, number>();
    const place = (corner: number) => body.vertices[corner].map((value) => value.toFixed(4)).join();
    body.faces.forEach((face) => face.forEach((corner, side) => {
      const key = [place(corner), place(face[(side + 1) % 3])].sort().join("|");
      uses.set(key, (uses.get(key) ?? 0) + 1);
    }));
    expect([...uses.values()].every((count) => count % 2 === 0)).toBe(true);
  });

  it("are right with three colours and a turned opening", async () => {
    const hole = shape("hole", { hole: true, width: 12, depth: 20, height: 22, elevation: 9, rotationZ: 27 });
    const group = await grouped(...boards(8, [RED, LIGHT, BLUE]), hole);
    const { wrong, divided } = drawn(group);
    expect(divided).toBeGreaterThan(0);
    expect(wrong).toBeLessThan(0.01);
  });

  it("are right with parts lying askew in each other", async () => {
    const group = await grouped(
      shape("floor", { width: 40, depth: 4, height: 5 }),
      shape("leaning", { color: LIGHT, width: 30, depth: 30, height: 6, rotationX: 40 }),
      shape("askew", { color: BLUE, width: 24, depth: 24, height: 24, elevation: -5, rotationX: 20, rotationZ: 31 }),
      shape("hole", { hole: true, width: 9, depth: 60, height: 9, elevation: 1, rotation: 13 }),
    );
    expect(drawn(group).wrong).toBeLessThan(0.1);
  });

  it("follow a round part's many short sides, whichever part comes first", async () => {
    const pin = shape("pin", { kind: "cylinder", width: 16, depth: 16, sides: 48 } as Partial<WorkplaneShape>);
    const block = shape("block", { color: LIGHT, width: 40, depth: 40 });
    const hole = shape("hole", { hole: true, width: 30, depth: 60, height: 8, elevation: 6 });
    for (const parts of [[pin, block], [block, pin]]) {
      expect(drawn(await grouped(...parts, hole)).wrong).toBeLessThan(0.1);
    }
  }, 30_000);

  it("are right where the opening ends flush with one of the parts", async () => {
    const group = await grouped(
      shape("short", { width: 20, x: -10, height: 10 }),
      shape("long", { color: LIGHT, width: 40, height: 10, elevation: 10 }),
      shape("top", { color: BLUE, width: 40, height: 10, elevation: 20, rotation: 180 }),
      shape("hole", { hole: true, width: 20, x: 10, depth: 10, height: 40 }),
    );
    expect(drawn(group).wrong).toBeLessThan(0.01);
  });

  it("are right on the outside of round parts of one size too, where they lie in each other", async () => {
    const round = (id: string, color: string, elevation: number) => shape(id, { kind: "cylinder", color, width: 30, depth: 30, height: 10, elevation, sides: 48 } as Partial<WorkplaneShape>);
    const group = await grouped(round("low", RED, 0), round("middle", LIGHT, 10), round("high", BLUE, 18), shape("hole", { hole: true, width: 6, depth: 6, height: 40, elevation: -2 }));
    expect(drawn(group).wrong).toBeLessThan(0.1);
  });

  it("leave a group alone whose triangles each lie in one part", async () => {
    const group = await grouped(shape("one", { x: -10 }), shape("other", { color: LIGHT, x: 10, height: 10 }), shape("hole", { hole: true, x: -10, width: 8, depth: 8, height: 40 }));
    expect(drawn(group)).toMatchObject({ divided: undefined, wrong: 0 });
  });
});

describe("the walls of an opening through a painted body", () => {
  it("have the body's own colour, whatever paint lies around them", async () => {
    // The whole wall merged with its two colours, then the window cut: its sides were half in one, half in the other.
    const painted = (await mergedGroupBody(await grouped(...boards(5, [RED, LIGHT]))))!;
    expect(painted.paint?.length).toBeGreaterThan(0);
    const group = await grouped(painted, shape("hole", { hole: true, width: 12, depth: 20, height: 17, elevation: 4 }));
    const { corners, colorOf } = drawn(group);
    const colors = new Set<string>();
    for (let triangle = 0; triangle * 3 < corners.length; triangle += 1) {
      if (corners.slice(triangle * 3, triangle * 3 + 3).every((corner) => Math.abs(Math.abs(corner.x) - 6) < 0.05)) colors.add(colorOf(triangle));
    }
    expect([...colors]).toEqual([painted.color]);
    // Outside it keeps its paint.
    expect(new Set(corners.flatMap((_, index) => (index % 3 ? [] : [colorOf(index / 3)])))).toEqual(new Set([RED, LIGHT]));
  });
});

describe("partColorFaces at a cut wall", () => {
  const box = (min: [number, number, number], max: [number, number, number], segments = 1) => {
    const [x, y, z] = [0, 1, 2].map((axis) => max[axis] - min[axis]);
    const geometry = new THREE.BoxGeometry(x, y, z, segments, 1, 1).toNonIndexed();
    geometry.translate((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
    return Float32Array.from(geometry.getAttribute("position").array);
  };
  const source = (positions: Float32Array, color: [number, number, number], order: number): PartColorSource => ({ positions, groups: [], color, partKey: `${order}`, order, mirrored: false });
  // One triangle of a wall at x = 10, looking to +x, from the lower part into the upper one.
  const wall = Float32Array.from([10, 2, 2, 10, 18, 2, 10, 2, 8]);

  it("divides the wall at a border whose edge lies in the wall's plane", () => {
    // Both parts have a row of corners at x = 10: no face of theirs runs through the plane there, two meet in it.
    const sources = [source(box([0, 0, 0], [20, 10, 10], 2), [1, 0, 0], 0), source(box([0, 10, 0], [20, 20, 10], 2), [0, 0, 1], 1)];
    const { colors, cut } = partColorFaces({ positions: wall, normals: null, offsetY: 0, sources });
    expect(cut?.count).toBe(1);
    for (let triangle = 0; triangle * 9 < cut!.positions.length; triangle += 1) {
      const middle = (cut!.positions[triangle * 9 + 1] + cut!.positions[triangle * 9 + 4] + cut!.positions[triangle * 9 + 7]) / 3;
      expect([colors[triangle * 9], colors[triangle * 9 + 2]]).toEqual(middle < 10 ? [1, 0] : [0, 1]);
    }
  });

  it("does not divide a triangle for a strip too narrow to see", () => {
    // The upper part ends 0.01 mm inside the wall's lower corner, then 1 mm inside it.
    for (const [border, count] of [[2.01, undefined], [3, 1]] as const) {
      const sources = [source(box([0, 0, 0], [20, border, 10]), [1, 0, 0], 0), source(box([0, border, 0], [20, 20, 10]), [0, 0, 1], 1)];
      const { colors, cut } = partColorFaces({ positions: wall, normals: null, offsetY: 0, sources });
      expect(cut?.count).toBe(count);
      if (!cut) expect(Array.from(colors.slice(0, 3))).toEqual([0, 0, 1]);
    }
  });

  it("does not divide it where both parts have the same colour", () => {
    const sources = [source(box([0, 0, 0], [20, 10, 10]), [1, 0, 0], 0), source(box([0, 10, 0], [20, 20, 10]), [1, 0, 0], 1)];
    expect(partColorFaces({ positions: wall, normals: null, offsetY: 0, sources }).cut).toBeNull();
  });

  it("leaves the seam of two balls alone, where the group's mesh lies a hair beside theirs", () => {
    const ball = (id: string, color: string, x: number) => shape(id, { kind: "sphere", color, x, steps: 48 } as Partial<WorkplaneShape>);
    const parts = [ball("left", RED, -6), ball("right", BLUE, 6)];
    const mesh = buildGroupDisplayMesh(shape("balls", { kind: "mesh", width: 32, groupedShapes: parts, groupedBaseWidth: 32, groupedBaseDepth: 20, groupedBaseHeight: 20, multicolor: true }))!;
    expect(buildPartColoredMeshGeometry(mesh, parts)!.userData.splitTriangleCount).toBeUndefined();
  });

  it("takes the faces a painted body has in one colour as one closed body", async () => {
    const painted = (await mergedGroupBody(await grouped(...boards(4, [RED, LIGHT]))))!;
    const group = await grouped(painted, shape("hole", { hole: true, width: 10, depth: 20, height: 11, elevation: 4 }));
    const { sources } = partColorInput(group.importedMesh!, group.groupedShapes!)!;
    expect(sources).toHaveLength(2);
    expect(new Set(sources.map(({ paintOn }) => paintOn?.body)).size).toBe(1);
    expect(new Set(sources.map(({ paintOn }) => hex(...paintOn!.color)))).toEqual(new Set([painted.color]));
  });
});
