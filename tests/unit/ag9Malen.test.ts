import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import type { MeshData, Vec3 } from "@/lib/editorMeshCore";
import { normalizePaintStroke, type PaintStroke, type PaintVec3 } from "@/lib/paint";
import { closeSeams, meshIsClosed, paintMeshWithStrokes, type PaintedMesh } from "@/lib/paintMesh";

/*
 * Laying a brush line onto a large mesh (paintMesh.ts) measured every stretch of the line for every face, looked for
 * each of its sixteen starting faces over the whole mesh, and put the mesh together again with every stroke laid on
 * later. Now a stretch is measured only for a point in its box, a face too far off to be the nearest is left out,
 * and a closed mesh this gave out uncut is taken as it is. What is painted must be what it was: held here against
 * a plain count of the faces near the line, and a later stroke against the same stroke laid onto a copy of the mesh.
 */

let kernel: ManifoldToplevel;
beforeAll(async () => {
  kernel = await manifoldModule();
  kernel.setup();
});

const RED = "#e03131";
const GREEN = "#2f9e44";
const BLUE = "#1971c2";
const size: PaintVec3 = [20, 20, 20];

function meshOf(geometry: THREE.BufferGeometry, shift: Vec3 = [0, 0, 0]): MeshData {
  const position = geometry.getAttribute("position");
  const vertices: Vec3[] = [];
  for (let index = 0; index < position.count; index += 1) vertices.push([position.getX(index) + shift[0], position.getY(index) + shift[1], position.getZ(index) + shift[2]]);
  const faces: [number, number, number][] = [];
  const order = geometry.getIndex();
  const count = order ? order.count : position.count;
  for (let index = 0; index < count; index += 3) faces.push(order ? [order.getX(index), order.getX(index + 1), order.getX(index + 2)] : [index, index + 1, index + 2]);
  return { name: "mesh", vertices, faces };
}

/** A line of `count` points part of the way round a sphere of radius 10 about the origin, on a circle tilted about x. */
function lineRound(count: number, share: number, tilt: number, diameter: number, color = RED): PaintStroke {
  const turn = new THREE.Matrix4().makeRotationX(THREE.MathUtils.degToRad(tilt));
  const path: PaintVec3[] = [];
  const normals: PaintVec3[] = [];
  for (let index = 0; index < count; index += 1) {
    const angle = (index / (count - 1)) * Math.PI * 2 * share;
    const normal = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)).applyMatrix4(turn);
    normals.push(normal.toArray());
    path.push(normal.clone().multiplyScalar(10).toArray());
  }
  return normalizePaintStroke({ mode: "brush", color, size, diameter, path, normals })!;
}

/** Whether a face's middle lies within the line's half width of it: every stretch measured, as a plain count does. */
function middleNearLine(painted: PaintedMesh, face: number, stroke: PaintStroke) {
  const [a, b, c] = painted.faces[face].map((corner) => new THREE.Vector3(...painted.vertices[corner]));
  const middle = a.add(b).add(c).divideScalar(3);
  const path = stroke.path!.map((entry) => new THREE.Vector3(...entry));
  const segment = new THREE.Line3();
  const closest = new THREE.Vector3();
  let least = Number.POSITIVE_INFINITY;
  for (let index = 0; index + 1 < path.length; index += 1) {
    segment.set(path[index], path[index + 1]);
    least = Math.min(least, segment.closestPointToPoint(middle, true, closest).distanceTo(middle));
  }
  return least - stroke.diameter! / 2;
}

function sameMesh(a: PaintedMesh, b: PaintedMesh) {
  expect(a.vertices).toEqual(b.vertices);
  expect(a.faces).toEqual(b.faces);
  expect(a.colors).toEqual(b.colors);
  expect([a.skipped, a.cut, a.cutOk]).toEqual([b.skipped, b.cut, b.cutOk]);
}

describe("a brush line on a mesh of many faces (Antigravity check 9)", () => {
  it("colours, without the kernel, the faces whose middles lie within the line, and no others", () => {
    const sphere = meshOf(new THREE.SphereGeometry(10, 96, 64));
    const stroke = lineRound(250, 0.75, 25, 4);
    const painted = paintMeshWithStrokes(null, sphere, [stroke], size);
    expect(painted.cut).toBe(false);
    let within = 0;
    painted.faces.forEach((_, face) => {
      const over = middleNearLine(painted, face, stroke);
      // A face at the rim, within a rounding of the line's edge, may fall either way.
      if (Math.abs(over) < 1e-9) return;
      expect(painted.colors[face]).toBe(over < 0 ? RED : null);
      if (over < 0) within += 1;
    });
    expect(within).toBeGreaterThan(1000);
  });

  it("finds a line's faces on two bodies apart: each stretch of it starts from the face under its own point", () => {
    const left = meshOf(new THREE.SphereGeometry(10, 48, 32));
    const right = meshOf(new THREE.SphereGeometry(10, 48, 32), [30, 0, 0]);
    const both: MeshData = {
      name: "two",
      vertices: [...left.vertices, ...right.vertices],
      faces: [...left.faces, ...right.faces.map(([a, b, c]): [number, number, number] => [a + left.vertices.length, b + left.vertices.length, c + left.vertices.length])],
    };
    // Over the top of the left sphere, through the air, over the top of the right one.
    const path: PaintVec3[] = [];
    const normals: PaintVec3[] = [];
    for (const centre of [0, 30]) {
      for (let index = 0; index <= 20; index += 1) {
        const angle = THREE.MathUtils.degToRad(-30 + index * 3);
        path.push([centre + Math.sin(angle) * 10, Math.cos(angle) * 10, 0]);
        normals.push([Math.sin(angle), Math.cos(angle), 0]);
      }
    }
    const stroke = normalizePaintStroke({ mode: "brush", color: RED, size, diameter: 3, path, normals })!;
    for (const runtime of [null, kernel]) {
      const painted = paintMeshWithStrokes(runtime, both, [stroke], size);
      expect(painted.skipped).toBe(0);
      let onLeft = 0;
      let onRight = 0;
      painted.faces.forEach(([a], face) => {
        if (painted.colors[face] !== RED) return;
        const [x, y] = painted.vertices[a];
        // Paint lies on the tops only, where the line ran.
        expect(y).toBeGreaterThan(7);
        if (x < 15) onLeft += 1;
        else onRight += 1;
      });
      expect(onLeft).toBeGreaterThan(10);
      expect(onRight).toBeGreaterThan(10);
      if (runtime) expect(meshIsClosed(painted.faces, painted.vertices.length)).toBe(true);
    }
  });

  it("lays a later stroke onto the mesh it gave out, uncut, as onto a copy of it that is put together anew", () => {
    const sphere = meshOf(new THREE.SphereGeometry(10, 64, 48).toNonIndexed());
    const first = paintMeshWithStrokes(null, sphere, [lineRound(120, 0.6, 25, 4)], size);
    const later = [lineRound(90, 0.5, -40, 3, GREEN), normalizePaintStroke({ mode: "fill", color: BLUE, size, point: [0, 10, 0], normal: [0, 1, 0], angle: 2 })!];
    const onItself = paintMeshWithStrokes(null, { name: "m", vertices: first.vertices, faces: first.faces }, later, size, first.colors);
    const copy: MeshData = { name: "m", vertices: first.vertices.map((vertex): Vec3 => [...vertex]), faces: first.faces.map((face): [number, number, number] => [...face]) };
    const onCopy = paintMeshWithStrokes(null, copy, later, size, first.colors);
    sameMesh(onItself, onCopy);
    expect(onItself.colors.filter((color) => color === GREEN).length).toBeGreaterThan(100);
    expect(onItself.colors.filter((color) => color === RED).length).toBeGreaterThan(100);
    expect(onItself.colors.filter((color) => color === BLUE).length).toBeGreaterThan(0);
    // What it gave out is what closeSeams leaves of it: the very same corners and faces.
    const again = closeSeams(first.vertices.flat(), first.faces.flat(), 1e-6);
    expect(again.closed).toBe(true);
    expect(again.positions).toEqual(first.vertices.flat());
    expect(again.faces).toEqual(first.faces.flat());
  });

  it("lays a later stroke with the kernel onto the mesh a cut left, as onto a copy of it", () => {
    const sphere = meshOf(new THREE.SphereGeometry(10, 48, 32));
    const first = paintMeshWithStrokes(kernel, sphere, [lineRound(60, 0.6, 25, 4)], size);
    expect(first.cut).toBe(true);
    const later = [lineRound(60, 0.5, -40, 3, GREEN)];
    const onItself = paintMeshWithStrokes(kernel, { name: "m", vertices: first.vertices, faces: first.faces }, later, size, first.colors);
    const copy: MeshData = { name: "m", vertices: first.vertices.map((vertex): Vec3 => [...vertex]), faces: first.faces.map((face): [number, number, number] => [...face]) };
    sameMesh(onItself, paintMeshWithStrokes(kernel, copy, later, size, first.colors));
    expect(meshIsClosed(onItself.faces, onItself.vertices.length)).toBe(true);
    // The second line crosses the first: both colours lie on the sphere, each about as large as its line.
    const area = (color: string) => onItself.faces.reduce((sum, [a, b, c], face) => (onItself.colors[face] === color
      ? sum + new THREE.Triangle(new THREE.Vector3(...onItself.vertices[a]), new THREE.Vector3(...onItself.vertices[b]), new THREE.Vector3(...onItself.vertices[c])).getArea()
      : sum), 0);
    expect(area(GREEN)).toBeGreaterThan(0.5 * 2 * Math.PI * 10 * 3 * 0.85);
    expect(area(GREEN)).toBeLessThan(0.5 * 2 * Math.PI * 10 * 3 * 1.25);
    expect(area(RED)).toBeGreaterThan(0.6 * 2 * Math.PI * 10 * 4 * 0.6);
  });

  it("colours whole faces near the line on a mesh that is not closed, the kernel left out", () => {
    // Not closed: every face's neighbours are looked for over the whole mesh, as before.
    const whole = meshOf(new THREE.SphereGeometry(10, 48, 32));
    const open: MeshData = { ...whole, faces: whole.faces.filter((_, index) => index % 29 !== 3) };
    const stroke = lineRound(80, 0.4, 10, 4);
    const painted = paintMeshWithStrokes(kernel, open, [stroke], size);
    expect(painted.cut).toBe(false);
    expect(painted.faces.length).toBe(open.faces.length);
    const reds = painted.colors.filter((color) => color === RED).length;
    expect(reds).toBeGreaterThan(50);
    painted.faces.forEach((_, face) => {
      if (painted.colors[face] === RED) expect(middleNearLine(painted, face, stroke)).toBeLessThanOrEqual(1e-9);
    });
  });
});
