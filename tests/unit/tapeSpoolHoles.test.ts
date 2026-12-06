import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import { pickModelTapeCandidate, tapeCentresNear, tapeRimOpen } from "@/components/workplane/viewportTape";
import { RENDER_LAYER_SHAPES } from "@/components/workplane/viewportPicking";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { regularPolygonLoops } from "@/lib/tapeCircle";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #2464, after 1.194.0: on a filament spool - two discs full of hexagon holes on a hub - the tape measure
 * caught the rim of the hub only with the pointer dead on it, and the middle of a hexagon hole hardly at all. The
 * corners of the holes in the disc behind, hidden by the front one, took the click, a hexagon hole had no middle on
 * offer, and the flat walls of a hole, seen through it, had theirs.
 */

const SIZE = 800;
const HEX = 3;
const HUB = 27.5;

function hexagon(cx: number, cy: number) {
  const path = new THREE.Path();
  for (let index = 0; index <= 6; index += 1) {
    const angle = (index / 6) * Math.PI * 2;
    if (index === 0) path.moveTo(cx + HEX * Math.cos(angle), cy + HEX * Math.sin(angle));
    else path.lineTo(cx + HEX * Math.cos(angle), cy + HEX * Math.sin(angle));
  }
  return path;
}

/** The hexagon holes' middles, in rings round the hub, in the disc's own plane. */
const HOLE_CENTRES = [40, 52, 64].flatMap((ring) => Array.from({ length: Math.round(ring / 2.2) }, (_, index) => {
  const angle = (index / Math.round(ring / 2.2)) * Math.PI * 2;
  return [ring * Math.cos(angle), ring * Math.sin(angle)] as const;
}));

/** One disc, 5 thick and 160 wide, with the hub hole and the hexagon holes, lying flat at height `base`. */
function disc(base: number) {
  const outline = new THREE.Shape();
  outline.absarc(0, 0, 80, 0, Math.PI * 2, false);
  const hub = new THREE.Path();
  hub.absarc(0, 0, HUB, 0, Math.PI * 2, true);
  outline.holes.push(hub, ...HOLE_CENTRES.map(([x, y]) => hexagon(x, y)));
  return new THREE.ExtrudeGeometry(outline, { depth: 5, bevelEnabled: false, curveSegments: 48 }).rotateX(-Math.PI / 2).translate(0, base, 0);
}

function spool() {
  const positions = [...disc(0).getAttribute("position").array, ...disc(58).getAttribute("position").array];
  const shape = {
    id: "spool", name: "Spool", kind: "mesh", color: "#f7e65a", x: 0, z: 0, elevation: 0, size: 160, width: 160, depth: 160, height: 63, rotation: 0,
    importedMesh: { positions, baseWidth: 160, baseDepth: 160, baseHeight: 63, triangleCount: positions.length / 9, sourceFormat: "json" },
  } as WorkplaneShape;
  const object = createShapeObject(shape, false);
  const shapeLayer = new THREE.Group();
  shapeLayer.add(object);
  shapeLayer.updateMatrixWorld(true);
  // From above and to the side, as the spool is looked at: the holes of the lower disc show between those of the top one.
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 5000);
  camera.position.set(120, 330, 160);
  camera.lookAt(0, 30, 0);
  camera.updateMatrixWorld(true);
  const state = {
    renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: SIZE, height: SIZE }) } },
    pointer: new THREE.Vector2(),
    raycaster: new THREE.Raycaster(),
    camera,
    scene: new THREE.Scene(),
    shapeLayer,
    shapeRecords: new Map([[shape.id, { object }]]),
    sectionPlane: null,
  } as unknown as ThreeState;
  return state;
}

function screenOf(state: ThreeState, point: THREE.Vector3) {
  const projected = point.clone().project(state.camera);
  return { x: ((projected.x + 1) / 2) * SIZE, y: ((1 - projected.y) / 2) * SIZE };
}

/** As the editor picks: the centres near the pointer, then the point, leaving out what a body hides. */
function pick(state: ThreeState, x: number, y: number, wholeEdges: boolean) {
  const near = tapeCentresNear(state, ["spool"], x, y);
  return pickModelTapeCandidate(state, ["spool"], x, y, null, null, false, true, wholeEdges, near.snap);
}

describe("regular polygons among straight edges (Discussion #2464)", () => {
  const corners = (count: number, radius: number, z = 0) => Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2;
    return new THREE.Vector3(radius * Math.cos(angle) + 10, radius * Math.sin(angle) - 4, z);
  });
  const sides = (points: THREE.Vector3[]) => points.map((point, index) => [point, points[(index + 1) % points.length]]);

  it("finds a hexagon whose sides are separate edges, with the wall's edges at its corners", () => {
    const top = corners(6, 3);
    const bottom = corners(6, 3, -5);
    const paths = [...sides(top), ...sides(bottom), ...top.map((point, index) => [point, bottom[index]])];
    const loops = regularPolygonLoops(paths);
    expect(loops).toHaveLength(2);
    for (const loop of loops) {
      expect(loop.sides).toBe(6);
      expect(loop.radius).toBeCloseTo(3, 6);
      expect(loop.inner).toBeCloseTo(3 * Math.cos(Math.PI / 6), 6);
      expect(loop.center.x).toBeCloseTo(10, 6);
      expect(loop.center.y).toBeCloseTo(-4, 6);
      expect(Math.abs(loop.normal.z)).toBeCloseTo(1, 6);
    }
  });

  it("finds a square, but not a rectangle, an open outline or one with sides of different lengths", () => {
    expect(regularPolygonLoops(sides(corners(4, 5)))).toHaveLength(1);
    const rectangle = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(8, 0, 0), new THREE.Vector3(8, 4, 0), new THREE.Vector3(0, 4, 0)];
    expect(regularPolygonLoops(sides(rectangle))).toHaveLength(0);
    expect(regularPolygonLoops(sides(corners(6, 3)).slice(0, 5))).toHaveLength(0);
    const uneven = corners(6, 3);
    uneven[2].multiplyScalar(1.1);
    expect(regularPolygonLoops(sides(uneven))).toHaveLength(0);
  });

  it("keeps two loops round one middle apart: a hexagon nut and its hole, a plate and a square hole in it", () => {
    const nut = regularPolygonLoops([...sides(corners(6, 10)), ...sides(corners(6, 4))]);
    expect(nut.map((loop) => loop.radius).sort((a, b) => a - b)).toEqual([expect.closeTo(4, 6), expect.closeTo(10, 6)]);
    // Two squares across each other round one middle, in planes at a right angle.
    const flat = sides(corners(4, 5));
    const upright = sides(corners(4, 5).map((point) => new THREE.Vector3(10, point.y, point.x - 10)));
    expect(regularPolygonLoops([...flat, ...upright])).toHaveLength(2);
  });

  it("finds the rim of a square hole as deep as it is wide, whose rim edges are also the sides of its square walls", () => {
    const top = corners(4, 5);
    const bottom = top.map((point) => point.clone().setZ(-5 * Math.SQRT2));
    const loops = regularPolygonLoops([...sides(top), ...sides(bottom), ...top.map((point, index) => [point, bottom[index]])]);
    expect(loops.filter((loop) => Math.abs(loop.normal.z) > 0.999)).toHaveLength(2);
    expect(loops).toHaveLength(6);
  });

  it("finds the square hole of a plate from its mesh edges", () => {
    const outline = new THREE.Shape();
    outline.moveTo(0, 0).lineTo(30, 0).lineTo(30, 30).lineTo(0, 30).lineTo(0, 0);
    const hole = new THREE.Path();
    hole.moveTo(2, 2).lineTo(2, 7).lineTo(7, 7).lineTo(7, 2).lineTo(2, 2);
    outline.holes.push(hole);
    const edges = new THREE.EdgesGeometry(new THREE.ExtrudeGeometry(outline, { depth: 5, bevelEnabled: false }), 20);
    const array = edges.getAttribute("position").array;
    const paths: THREE.Vector3[][] = [];
    for (let at = 0; at + 5 < array.length; at += 6) paths.push([new THREE.Vector3(array[at], array[at + 1], array[at + 2]), new THREE.Vector3(array[at + 3], array[at + 4], array[at + 5])]);
    const holes = regularPolygonLoops(paths).filter((loop) => Math.abs(loop.normal.z) > 0.999 && loop.radius < 4);
    expect(holes).toHaveLength(2);
    for (const loop of holes) {
      expect(loop.center.x).toBeCloseTo(4.5, 6);
      expect(loop.center.y).toBeCloseTo(4.5, 6);
    }
  });

  it("finds the middle cell of a honeycomb and the middle square of a cross, whose sides all belong to a neighbour too", () => {
    const cell = (cx: number, cy: number) => Array.from({ length: 6 }, (_, index) => {
      const angle = (index / 6) * Math.PI * 2;
      return new THREE.Vector3(cx + 2 * Math.cos(angle), cy + 2 * Math.sin(angle), 0);
    });
    const middles: Array<[number, number]> = [[0, 0], ...Array.from({ length: 6 }, (_, index) => {
      const angle = Math.PI / 6 + (index / 6) * Math.PI * 2;
      return [2 * Math.sqrt(3) * Math.cos(angle), 2 * Math.sqrt(3) * Math.sin(angle)] as [number, number];
    })];
    // The middle cell last, so its neighbours are walked first.
    const honeycomb = regularPolygonLoops([...middles.slice(1), middles[0]].flatMap(([x, y]) => sides(cell(x, y))));
    expect(honeycomb).toHaveLength(7);
    expect(honeycomb.some((loop) => loop.center.length() < 1e-6)).toBe(true);
    const square = (cx: number, cy: number) => [[0, 0], [2, 0], [2, 2], [0, 2]].map(([x, y]) => new THREE.Vector3(cx + x, cy + y, 0));
    const cross = regularPolygonLoops([[0, 2], [2, 0], [4, 2], [2, 4], [2, 2]].flatMap(([x, y]) => sides(square(x, y))));
    expect(cross).toHaveLength(5);
  });

  it("counts a nut's outline as filled and only its hole as open", () => {
    const outline = new THREE.Shape();
    const hole = new THREE.Path();
    for (let index = 0; index <= 6; index += 1) {
      const angle = (index / 6) * Math.PI * 2;
      if (index === 0) { outline.moveTo(10, 0); hole.moveTo(4, 0); }
      else { outline.lineTo(10 * Math.cos(angle), 10 * Math.sin(angle)); hole.lineTo(4 * Math.cos(angle), 4 * Math.sin(angle)); }
    }
    outline.holes.push(hole);
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 5, bevelEnabled: false }), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    mesh.layers.set(RENDER_LAYER_SHAPES);
    mesh.updateMatrixWorld(true);
    const up = new THREE.Vector3(0, 0, 1);
    const top = new THREE.Vector3(0, 0, 5);
    expect(tapeRimOpen(mesh, { center: top, radius: 4, inner: 4 * Math.cos(Math.PI / 6), normal: up })).toBe(true);
    expect(tapeRimOpen(mesh, { center: top, radius: 10, inner: 10 * Math.cos(Math.PI / 6), normal: up })).toBe(false);
  });

  it("goes through the edges of a spool full of hexagon holes quickly", () => {
    const paths: THREE.Vector3[][] = [];
    for (const base of [0, 58]) {
      const array = new THREE.EdgesGeometry(disc(base), 20).getAttribute("position").array;
      for (let at = 0; at + 5 < array.length; at += 6) paths.push([new THREE.Vector3(array[at], array[at + 1], array[at + 2]), new THREE.Vector3(array[at + 3], array[at + 4], array[at + 5])]);
    }
    const started = performance.now();
    const loops = regularPolygonLoops(paths);
    const took = performance.now() - started;
    // Each hexagon hole's two rims in each disc.
    expect(loops.filter((loop) => loop.sides === 6)).toHaveLength(HOLE_CENTRES.length * 4);
    expect(took).toBeLessThan(400);
  });
});

describe("the tape measure on a spool full of hexagon holes (Discussion #2464)", () => {
  it("catches the middle of a hexagon hole in the front disc from a few pixels off, whole edges or not", () => {
    const state = spool();
    let caught = 0;
    let tried = 0;
    for (const [x, y] of HOLE_CENTRES) {
      const centre = new THREE.Vector3(x, 63, -y);
      const at = screenOf(state, centre);
      for (const [dx, dy] of [[0, 0], [2, 1], [-2, 2], [1, -2]]) {
        for (const wholeEdges of [false, true]) {
          const picked = pick(state, at.x + dx, at.y + dy, wholeEdges);
          tried += 1;
          if (picked?.centre === "hole" && new THREE.Vector3(picked.x, picked.y, picked.z).distanceTo(centre) < 1e-3) caught += 1;
        }
      }
    }
    expect(caught / tried).toBeGreaterThan(0.98);
  });

  it("catches the rim of the hub from inside and outside it, all round, as one whole circle", () => {
    const state = spool();
    const middle = screenOf(state, new THREE.Vector3(0, 63, 0));
    for (let step = 0; step < 12; step += 1) {
      const angle = (step / 12) * Math.PI * 2;
      const rim = screenOf(state, new THREE.Vector3(HUB * Math.cos(angle), 63, -HUB * Math.sin(angle)));
      const away = { x: rim.x - middle.x, y: rim.y - middle.y };
      const length = Math.hypot(away.x, away.y);
      for (const offset of [-2, 0, 2, 5]) {
        const picked = pick(state, rim.x + (away.x / length) * offset, rim.y + (away.y / length) * offset, true);
        expect(picked?.attachment?.kind).toBe("edge");
        // Inside the hub, its rims further down show too, under the pointer.
        expect(offset < 0 ? [0, 5, 58, 63].some((y) => Math.abs(picked!.y - y) < 1e-3) : Math.abs(picked!.y - 63) < 1e-3).toBe(true);
        expect(Math.hypot(picked!.x, picked!.z)).toBeCloseTo(HUB, 0);
        // The whole rim, one closed circle, so a click measures it all.
        expect(picked!.edge!.normalizedPoints.length).toBeGreaterThan(40);
      }
    }
  });
});
