import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { NORMAL_IMPORTED_SELECTION_EDGE_ANGLE, buildPartColoredMeshGeometry, createShapeObject, getImportedMeshGeometry } from "@/components/workplane/viewportShapeObjects";
import { buildGroupDisplayMesh, buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const RED = "#ff0000";
const BLUE = "#0000ff";

function part(id: string, kind: string, x: number, z: number, color: string, width = 20, height = 20): WorkplaneShape {
  return {
    id, name: id, kind, color, x, z, elevation: 0, size: width, width, depth: width, height, rotation: 0,
  } as unknown as WorkplaneShape;
}

/** Whether a point lies on a part's own surface: a short ray along the face normal, from either side, meets it there. */
function surfaceProbe(source: WorkplaneShape) {
  const object = createShapeObject(source, false, undefined, false);
  object.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  object.traverse((node) => { if (node instanceof THREE.Mesh && node.visible) meshes.push(node); });
  const raycaster = new THREE.Raycaster();
  // The viewport keeps shape meshes off layer 0, which a default raycaster ignores.
  raycaster.layers.enableAll();
  const eps = 1e-2;
  return (point: THREE.Vector3, normal: THREE.Vector3) => {
    for (const side of [1, -1]) {
      const origin = point.clone().addScaledVector(normal, eps * side);
      raycaster.set(origin, normal.clone().multiplyScalar(-side));
      const hit = raycaster.intersectObjects(meshes, false)[0];
      if (hit && Math.abs(hit.distance - eps) < 1e-3 && Math.abs(hit.face!.normal.clone().transformDirection(hit.object.matrixWorld).dot(normal)) > 0.999) return true;
    }
    return false;
  };
}

/**
 * Samples every triangle of the coloured mesh and compares its colour with the part(s) whose own surface
 * really passes through the sampled point. Returns how much area carries the wrong colour, and how many
 * triangles straddle the boundary between two parts' exclusive regions (no single colour can be right).
 */
function surfaceReport(geometry: THREE.BufferGeometry, parts: WorkplaneShape[]) {
  const position = geometry.getAttribute("position");
  const color = geometry.getAttribute("color");
  const owners = parts.filter((p) => !p.hole).map((p) => ({ part: p, on: surfaceProbe(p), rgb: new THREE.Color(p.color) }));
  const [a, b, c, point, normal, edge] = [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3());
  const grid = 8;
  let wrongArea = 0;
  let totalArea = 0;
  let straddling = 0;
  let unowned = 0;
  const wrongTriangles: number[] = [];
  for (let offset = 0; offset < position.count; offset += 3) {
    a.fromBufferAttribute(position, offset);
    b.fromBufferAttribute(position, offset + 1);
    c.fromBufferAttribute(position, offset + 2);
    normal.subVectors(b, a).cross(edge.subVectors(c, a)).normalize();
    const area = new THREE.Triangle(a, b, c).getArea();
    const triangleColor = new THREE.Color(color.getX(offset), color.getY(offset), color.getZ(offset));
    const exclusive = new Set<string>();
    let samples = 0;
    let wrong = 0;
    for (let i = 0; i <= grid; i += 1) {
      for (let j = 0; j <= grid - i; j += 1) {
        const u = (i + 1 / 3) / (grid + 1);
        const v = (j + 1 / 3) / (grid + 1);
        point.copy(a).multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v);
        const on = owners.filter((entry) => entry.on(point, normal));
        if (on.length === 0) { unowned += 1; continue; }
        samples += 1;
        if (on.length === 1) exclusive.add(on[0].part.id);
        if (!on.some((entry) => entry.rgb.equals(triangleColor))) wrong += 1;
      }
    }
    if (exclusive.size > 1) straddling += 1;
    totalArea += area;
    if (samples > 0) { wrongArea += area * (wrong / samples); if (wrong) wrongTriangles.push(offset / 3); }
  }
  return { triangles: position.count / 3, straddling, unowned, wrongTriangles: wrongTriangles.length, wrongArea, totalArea, wrongShare: totalArea > 0 ? wrongArea / totalArea : 0 };
}

type Placement = { sides: number; width: number; x: number; z: number; rotation: number };

async function buildColoured(placement: Placement, order: "cube-first" | "polygon-first" = "cube-first") {
  const cube = part("cube", "box", 0, 0, RED);
  const polygon = { ...part("polygon", "polygon", placement.x, placement.z, BLUE, placement.width), sides: placement.sides, rotation: placement.rotation } as WorkplaneShape;
  const built = await buildGroupedShapeFromSelection(order === "cube-first" ? [cube, polygon] : [polygon, cube], 100_000);
  const group = built.group!;
  const mesh = buildGroupDisplayMesh(group)!;
  expect(mesh).toBeTruthy();
  const geometry = buildPartColoredMeshGeometry(mesh, group.groupedShapes!)!;
  expect(geometry).toBeTruthy();
  return { group, mesh, geometry, parts: group.groupedShapes! };
}

// Placements where the merged top and bottom faces are re-triangulated across the cube/polygon boundary. Before the
// triangles were cut along the parts' own face edges, each of these carried triangles of one colour over ground
// that belongs to the other part.
const PLACEMENTS: Placement[] = [
  { sides: 4, width: 22, x: 5.5, z: 4.9, rotation: 35 },
  { sides: 8, width: 26, x: -1.3, z: 10.4, rotation: 83 },
  { sides: 7, width: 16, x: -4.7, z: 2.4, rotation: 7 },
  { sides: 7, width: 20, x: -4, z: -1.7, rotation: 83 },
  { sides: 3, width: 28, x: 3.7, z: 1.3, rotation: 66 },
  { sides: 6, width: 20, x: 11, z: 6, rotation: 0 },
];

describe("part colours on coplanar tops", () => {
  it.each(PLACEMENTS)("colours the joint top and bottom faces by the part that owns each area: %j", async (placement) => {
    const { geometry, parts } = await buildColoured(placement);
    const report = surfaceReport(geometry, parts);
    expect(report.wrongShare).toBeLessThan(1e-6);
    expect(report.wrongTriangles).toBe(0);
  });

  it("leaves the cuts out of the mesh when no triangle needs one", async () => {
    // Aligned tops that the kernel keeps triangulated along the boundary stay exactly as they were.
    const { geometry, mesh } = await buildColoured({ sides: 6, width: 20, x: 11, z: 6, rotation: 0 });
    if (geometry.userData.splitTriangleCount === undefined) {
      expect(geometry.getAttribute("position").count).toBe(mesh.triangleCount * 3);
      expect(geometry.userData.edgesSource).toBeUndefined();
    }
  });

  it("colours each part's own ground right whichever part comes first", async () => {
    // Where the parts overlap, the one higher in the Objects list wins (Issue #2212), so the order may change that
    // ground; the rest stays each part's own.
    for (const placement of PLACEMENTS.slice(0, 3)) {
      const second = await buildColoured(placement, "polygon-first");
      expect(surfaceReport(second.geometry, second.parts).wrongShare).toBeLessThan(1e-6);
    }
  });

  it("draws the edge lines of the uncut mesh, so no cut shows up as a stray stroke", async () => {
    const placement = PLACEMENTS[0];
    const { group, mesh, geometry } = await buildColoured(placement);
    expect(geometry.userData.splitTriangleCount).toBeGreaterThan(0);
    const object = createShapeObject({ ...group, importedMesh: mesh, multicolor: true } as WorkplaneShape, true);
    const lines: THREE.LineSegments[] = [];
    object.traverse((node) => { if (node instanceof THREE.LineSegments && node.userData.shapeEdge) lines.push(node); });
    expect(lines.length).toBeGreaterThan(0);
    const surface = object.children.find((child): child is THREE.Mesh => child instanceof THREE.Mesh && Boolean(child.userData.shapeSurface))!;
    expect(surface.geometry.getAttribute("color")).toBeTruthy();
    const plain = new THREE.EdgesGeometry(getImportedMeshGeometry(mesh), NORMAL_IMPORTED_SELECTION_EDGE_ANGLE);
    expect(lines[0].geometry.getAttribute("position").count).toBe(plain.getAttribute("position").count);
  });
});

// Tournesol01 on PR #2758: a support standing on the floor of a pocket has its underside in the floor's plane, turned
// the other way. A long floor triangle running past with its middle under the support took the support's colour.
describe("part colours under a part standing on a floor", () => {
  it("keeps the floor in the body's colour", () => {
    const body = part("body", "box", 0, 0, RED, 80, 9);
    const support = { ...part("support", "box", 0, 0, BLUE, 20, 10), elevation: 3 } as WorkplaneShape;
    // The floor of a pocket a hole cut into the body, at 3 mm, and one triangle on the plate.
    const positions = [-30, 3, 0, 0, 3, 8, 30, 3, 0, -30, 0, 0, 30, 0, 0, 0, 0, 8];
    const mesh = { positions, baseWidth: 80, baseDepth: 80, baseHeight: 9, triangleCount: 2, sourceFormat: "json" };
    const geometry = buildPartColoredMeshGeometry(mesh as unknown as NonNullable<WorkplaneShape["importedMesh"]>, [body, support])!;
    const color = geometry.getAttribute("color");
    expect(new THREE.Color(color.getX(0), color.getY(0), color.getZ(0)).getHexString()).toBe("ff0000");
  });

  it("does so for an imported support wound inside out", () => {
    const body = part("body", "box", 0, 0, RED, 80, 9);
    const box = new THREE.BoxGeometry(20, 10, 20).toNonIndexed().translate(0, 5, 0);
    const corners = Array.from(box.getAttribute("position").array);
    const inverted: number[] = [];
    for (let offset = 0; offset < corners.length; offset += 9) {
      inverted.push(...corners.slice(offset, offset + 3), ...corners.slice(offset + 6, offset + 9), ...corners.slice(offset + 3, offset + 6));
    }
    const support = {
      ...part("support", "mesh", 0, 0, BLUE, 20, 10), elevation: 3,
      importedMesh: { positions: inverted, baseWidth: 20, baseDepth: 20, baseHeight: 10, triangleCount: 12, sourceFormat: "stl" },
    } as unknown as WorkplaneShape;
    const positions = [-30, 3, 0, 0, 3, 8, 30, 3, 0, -30, 0, 0, 30, 0, 0, 0, 0, 8];
    const mesh = { positions, baseWidth: 80, baseDepth: 80, baseHeight: 9, triangleCount: 2, sourceFormat: "json" };
    const geometry = buildPartColoredMeshGeometry(mesh as unknown as NonNullable<WorkplaneShape["importedMesh"]>, [body, support])!;
    const color = geometry.getAttribute("color");
    expect(new THREE.Color(color.getX(0), color.getY(0), color.getZ(0)).getHexString()).toBe("ff0000");
  });
});

// Issue #2212: two round discs of the same height lying across each other. The kernel lays long triangles over the
// overlap and one disc's own ground; with many sides there were too many edges to cut along, and such a triangle took
// the colour found at its middle, which lies in the overlap.
describe("part colours of flush discs lying across each other (Issue #2212)", () => {
  const YELLOW = "#ffdd55";
  const BLACK = "#1a1a1a";

  async function discs(order: "yellow-first" | "black-first") {
    const yellow = { ...part("yellow", "cylinder", 0, 0, YELLOW, 44, 4), sides: 96 } as WorkplaneShape;
    const black = { ...part("black", "cylinder", 2, 22, BLACK, 32, 4), sides: 96 } as WorkplaneShape;
    const built = await buildGroupedShapeFromSelection(order === "yellow-first" ? [yellow, black] : [black, yellow], 100_000);
    const group = built.group!;
    const mesh = buildGroupDisplayMesh(group)!;
    const geometry = buildPartColoredMeshGeometry(mesh, group.groupedShapes!)!;
    return { group, geometry, parts: group.groupedShapes! };
  }

  /** The parts as solids to ask "is this point inside". */
  function insideTests(parts: WorkplaneShape[]) {
    const raycaster = new THREE.Raycaster();
    raycaster.layers.enableAll();
    const direction = new THREE.Vector3(0.5774, 0.5773, 0.5775).normalize();
    return parts.map((entry) => {
      const object = createShapeObject(entry, false, undefined, false);
      object.updateMatrixWorld(true);
      const meshes: THREE.Mesh[] = [];
      object.traverse((node) => { if (node instanceof THREE.Mesh && node.visible) meshes.push(node); });
      return (point: THREE.Vector3) => {
        raycaster.set(point, direction);
        return raycaster.intersectObjects(meshes, false).length % 2 === 1;
      };
    });
  }

  /** Top-face triangles, each with the parts whose own ground it reaches (sampled a hair below the top). */
  function topTriangles(geometry: THREE.BufferGeometry, parts: WorkplaneShape[]) {
    const inside = insideTests(parts);
    const position = geometry.getAttribute("position");
    const color = geometry.getAttribute("color");
    let top = -Infinity;
    for (let index = 0; index < position.count; index += 1) top = Math.max(top, position.getY(index));
    const result: Array<{ corners: THREE.Vector3[]; color: THREE.Color; own: Set<number> }> = [];
    for (let offset = 0; offset < position.count; offset += 3) {
      const corners = [0, 1, 2].map((corner) => new THREE.Vector3().fromBufferAttribute(position, offset + corner));
      if (corners.some((corner) => Math.abs(corner.y - top) > 1e-4)) continue;
      const own = new Set<number>();
      for (let i = 0; i <= 8; i += 1) {
        for (let j = 0; j <= 8 - i; j += 1) {
          const u = (i + 0.3) / 9.5;
          const v = (j + 0.3) / 9.5;
          const point = corners[0].clone().multiplyScalar(1 - u - v).addScaledVector(corners[1], u).addScaledVector(corners[2], v);
          point.y -= 0.05;
          const holders = inside.map((test, index) => (test(point) ? index : -1)).filter((index) => index >= 0);
          if (holders.length === 1) own.add(holders[0]);
        }
      }
      result.push({ corners, color: new THREE.Color(color.getX(offset), color.getY(offset), color.getZ(offset)), own });
    }
    return result;
  }

  it("keeps each disc's own ground in its own colour", async () => {
    for (const order of ["yellow-first", "black-first"] as const) {
      const { geometry, parts } = await discs(order);
      const triangles = topTriangles(geometry, parts);
      expect(triangles.some((triangle) => triangle.own.size === 1)).toBe(true);
      const wrong = triangles.filter((triangle) => triangle.own.size === 1 && triangle.color.getHexString() !== new THREE.Color(parts[[...triangle.own][0]].color).getHexString());
      expect(wrong.length).toBe(0);
    }
  }, 30_000);

  it("gives the overlap to the part higher in the Objects list", async () => {
    for (const order of ["yellow-first", "black-first"] as const) {
      const { geometry, parts } = await discs(order);
      const yellow = parts.find((entry) => entry.color === YELLOW)!;
      const black = parts.find((entry) => entry.color === BLACK)!;
      // Between the two middles, where both discs reach.
      const point = new THREE.Vector3(yellow.x + (black.x - yellow.x) * 0.6, 0, yellow.z + (black.z - yellow.z) * 0.6);
      const hit = topTriangles(geometry, parts).find((triangle) => new THREE.Triangle(
        ...(triangle.corners.map((corner) => new THREE.Vector3(corner.x, 0, corner.z)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]),
      ).containsPoint(point));
      expect(hit).toBeTruthy();
      expect(hit!.color.getHexString()).toBe(new THREE.Color(parts[0].color).getHexString());
    }
  }, 30_000);
});
