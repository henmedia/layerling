import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pullPartsApart, partsTogether, withPartsApart } from "@/components/workplane/partsApart";
import { renderFrame } from "@/components/workplane/renderFrame";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { overhangUniforms } from "@/components/workplane/viewportShapeObjects";
import { explodedShifts, type ExplodedPart } from "@/lib/explodedShifts";
import { EXPLODED_DIRECTIONS, EXPLODED_MOST, getExplodedView, setExplodedView, subscribeToExplodedView, TOGETHER } from "@/lib/explodedView";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * The exploded view of the presentation (Discussion #3129): the parts go apart for the picture, in the order they lie
 * on each other, and the design is never touched. Boxes and points are in the scene, where y is up.
 */

/** A body of boxes, each given as its two corners. */
type Boxes = [number, number, number, number, number, number][];

function geometryOf(boxes: Boxes) {
  const corners: number[] = [];
  for (const [x0, y0, z0, x1, y1, z1] of boxes) {
    const box = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed().translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    corners.push(...(box.getAttribute("position").array as Float32Array));
  }
  const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
  geometry.computeBoundingBox();
  return geometry;
}

function partOf(key: string, boxes: Boxes): ExplodedPart {
  const geometry = geometryOf(boxes);
  return { key, box: geometry.boundingBox!, triangles: () => geometry.getAttribute("position").array as Float32Array };
}

/** An open case 60 x 40 x 20 with walls of 2, a board in it, a lid with holes on it and two screws through the lid. */
const CASE: Record<string, Boxes> = {
  screw1: [[-24, 6, -14, -22, 22, -12], [-25, 22, -15, -21, 24, -11]],
  lid: [[-30, 20, -20, -24.5, 22, 20], [-21.5, 20, -20, 21.5, 22, 20], [24.5, 20, -20, 30, 22, 20], [-24.5, 20, -20, -21.5, 22, -14.5], [-24.5, 20, -11.5, -21.5, 22, 20], [21.5, 20, -20, 24.5, 22, 11.5], [21.5, 20, 14.5, 24.5, 22, 20]],
  board: [[-20, 4, -12, 20, 6, 12]],
  case: [[-30, 0, -20, 30, 2, 20], [-30, 2, -20, -28, 20, 20], [28, 2, -20, 30, 20, 20], [-28, 2, -20, 28, 20, -18], [-28, 2, 18, 28, 20, 20]],
  screw2: [[22, 6, 12, 24, 22, 14], [21, 22, 11, 25, 24, 15]],
};

describe("where the parts go", () => {
  it("takes a case apart upwards: the case stays, then the board, the lid and the screws", () => {
    const parts = Object.entries(CASE).map(([key, boxes]) => partOf(key, boxes));
    const shifts = explodedShifts(parts, "z");
    const up = (key: string) => shifts.get(key)!.y;
    expect(up("case")).toBe(0);
    expect(up("board")).toBeGreaterThan(0);
    expect(up("lid")).toBeGreaterThanOrEqual(up("board"));
    expect(up("screw1")).toBeGreaterThan(up("lid"));
    expect(up("screw2")).toBeCloseTo(up("screw1"), 6);
    for (const shift of shifts.values()) expect([shift.x, shift.z]).toEqual([0, 0]);
    // Clear of each other, one above the other.
    const at = Object.fromEntries(parts.map(({ key, box }) => [key, box.clone().translate(shifts.get(key)!)]));
    expect(at.board.min.y).toBeGreaterThan(at.case.max.y);
    expect(at.lid.min.y).toBeGreaterThan(at.board.max.y);
    expect(at.screw1.min.y).toBeGreaterThan(at.lid.max.y);
  });

  it("goes along the axes as the editor names them: x to the right, y to the back", () => {
    const parts = [partOf("a", [[0, 0, 0, 10, 10, 10]]), partOf("b", [[10, 0, 0, 20, 10, 10]]), partOf("c", [[0, 0, -10, 10, 10, 0]])];
    const alongX = explodedShifts(parts, "x");
    expect(alongX.get("a")!.x).toBe(0);
    expect(alongX.get("b")!.x).toBeGreaterThan(0);
    const alongY = explodedShifts(parts, "y");
    expect(alongY.get("a")!.z).toBeCloseTo(0, 9);
    expect(alongY.get("c")!.z).toBeLessThan(0);
  });

  it("moves nothing where nothing lies above another, nor a design of one part", () => {
    const beside = [partOf("a", [[0, 0, 0, 10, 10, 10]]), partOf("b", [[20, 0, 0, 30, 10, 10]])];
    expect([...explodedShifts(beside, "z").values()].every((shift) => shift.lengthSq() === 0)).toBe(true);
    for (const direction of EXPLODED_DIRECTIONS) expect(explodedShifts([beside[0]], direction).get("a")!.lengthSq()).toBe(0);
    expect(explodedShifts([], "all").size).toBe(0);
  });

  it("puts parts that lie around each other apart as well: an axle in its wheel", () => {
    const wheel = partOf("wheel", [[-10, 4, -10, -2, 8, 10], [2, 4, -10, 10, 8, 10], [-2, 4, -10, 2, 8, -2], [-2, 4, 2, 2, 8, 10]]);
    const axle = partOf("axle", [[-1.5, 0, -1.5, 1.5, 12, 1.5], [-3, 12, -3, 3, 13, 3]]);
    const shifts = explodedShifts([wheel, axle], "z");
    expect(shifts.get("wheel")!.y).toBe(0);
    expect(shifts.get("axle")!.y).toBeGreaterThan(8);
    // A plain one through two wheels, along its own way: from one side to the other.
    const ring = (x: number): Boxes => [[x, -10, -10, x + 6, -2, 10], [x, 2, -10, x + 6, 10, 10], [x, -2, -10, x + 6, 2, -2], [x, -2, 2, x + 6, 2, 10]];
    const along = explodedShifts([partOf("right", ring(20)), partOf("plain", [[-32, -1.5, -1.5, 32, 1.5, 1.5]]), partOf("left", ring(-26))], "x");
    expect(along.get("left")!.x).toBe(0);
    expect(along.get("plain")!.x).toBeGreaterThan(12);
    expect(along.get("right")!.x).toBeGreaterThan(along.get("plain")!.x + 12);
  });
});

/** The view as far as the exploded view needs it, with bodies as the editor hangs them in the scene. */
function viewWith(bodies: { id: string; boxes: Boxes; shape?: Partial<WorkplaneShape>; children?: { id: string; boxes: Boxes }[]; turn?: number }[]) {
  const scene = new THREE.Scene();
  const shapeLayer = new THREE.Group();
  scene.add(shapeLayer);
  const shapeRecords = new Map<string, { shape: WorkplaneShape; object: THREE.Object3D }>();
  for (const { id, boxes, shape, children, turn = 0 } of bodies) {
    const object = new THREE.Group();
    const [x, y, z] = [boxes[0]?.[0] ?? 0, 3, 5];
    object.position.set(x, y, z);
    object.rotation.set(turn, turn * 2, 0);
    object.updateMatrixWorld(true);
    const back = object.matrixWorld.clone().invert();
    if (children) {
      const content = new THREE.Group();
      content.userData.groupedShapeContent = true;
      content.scale.setScalar(2);
      object.add(content);
      object.updateMatrixWorld(true);
      const intoContent = content.matrixWorld.clone().invert();
      for (const child of children) {
        const mesh = new THREE.Mesh(geometryOf(child.boxes).applyMatrix4(intoContent));
        mesh.userData.groupChildId = child.id;
        content.add(mesh);
      }
    } else {
      object.add(new THREE.Mesh(geometryOf(boxes).applyMatrix4(back)));
    }
    shapeLayer.add(object);
    shapeRecords.set(id, { object, shape: { id, kind: "box", ...(children ? { groupOperation: "bundle", groupedShapes: children.map((child) => ({ id: child.id, kind: "box" })) } : {}), ...shape } as WorkplaneShape });
  }
  scene.updateMatrixWorld(true);
  // As in the editor (freezeStaticObjectMatrices): three.js does not work the matrix of a body out again by itself.
  shapeLayer.traverse((object) => { object.matrixAutoUpdate = false; });
  const camera = new THREE.PerspectiveCamera(45, 1.5);
  camera.position.set(100, 80, 120);
  const state = {
    scene, shapeLayer, shapeRecords, camera,
    controls: { target: new THREE.Vector3(), maxDistance: 1000, minZoom: 0.01 },
    renderer: { clippingPlanes: [] }, sectionPlane: null, flushHatchLayer: new THREE.Group(), needsRender: false, focusReach: null,
  } as unknown as ThreeState;
  return state;
}

/** Every matrix of the scene, to the last bit. */
function everyMatrix(state: ThreeState) {
  const all: number[] = [];
  state.scene.traverse((object) => all.push(...object.matrix.elements, ...object.matrixWorld.elements, object.matrixAutoUpdate ? 1 : 0));
  return all;
}

const boxIn = (state: ThreeState, id: string) => new THREE.Box3().setFromObject(state.shapeRecords.get(id)!.object);

describe("the parts in the view", () => {
  it("are apart only while the picture is drawn", () => {
    const state = viewWith(Object.entries(CASE).map(([id, boxes], index) => ({ id, boxes, turn: index * 0.3 })));
    const before = everyMatrix(state);
    const lid = boxIn(state, "lid");
    expect(pullPartsApart(state, 100, "z")).toBe(true);
    expect(everyMatrix(state)).toEqual(before);
    const drawn = withPartsApart(state, () => boxIn(state, "lid"));
    expect(drawn.min.y).toBeGreaterThan(lid.min.y + 10);
    expect(drawn.min.x).toBeCloseTo(lid.min.x, 4);
    expect(everyMatrix(state)).toEqual(before);
    expect(() => withPartsApart(state, () => { throw new Error("lost"); })).toThrow("lost");
    expect(everyMatrix(state)).toEqual(before);
    partsTogether(state);
    expect(withPartsApart(state, () => everyMatrix(state))).toEqual(before);
  });

  it("takes a bundle apart, also a turned and stretched one, and a group as one", () => {
    const children = [{ id: "low", boxes: [[0, 0, 0, 10, 10, 10]] as Boxes }, { id: "high", boxes: [[0, 10, 0, 10, 20, 10]] as Boxes }];
    const state = viewWith([{ id: "bundle", boxes: [], children, turn: 0.7 }]);
    const childBox = (id: string) => {
      let found: THREE.Object3D | null = null;
      state.scene.traverse((object) => { if (object.userData.groupChildId === id) found = object; });
      return new THREE.Box3().setFromObject(found!, true);
    };
    expect(pullPartsApart(state, 100, "z")).toBe(true);
    const [low, high] = withPartsApart(state, () => [childBox("low"), childBox("high")]);
    expect(low.min.y).toBeCloseTo(0, 4);
    expect(high.min.y).toBeGreaterThan(low.max.y + 0.5);
    expect(high.min.x).toBeCloseTo(0, 4);
    const group = viewWith([{ id: "group", boxes: [], children, shape: { groupOperation: "union" } as Partial<WorkplaneShape> }]);
    expect(pullPartsApart(group, 100, "z")).toBe(false);
  });

  it("leaves hidden parts out, takes each build plate apart by itself, and takes a loose hole along with its body", () => {
    const bodies = [
      { id: "low", boxes: [[0, 0, 0, 10, 10, 10]] as Boxes },
      { id: "high", boxes: [[0, 10, 0, 10, 20, 10]] as Boxes },
      { id: "hole", boxes: [[2, 12, 2, 4, 30, 4]] as Boxes, shape: { hole: true } },
      { id: "hidden", boxes: [[0, 20, 0, 10, 60, 10]] as Boxes, shape: { hidden: true } },
      { id: "elsewhere", boxes: [[0, 60, 0, 10, 70, 10]] as Boxes },
    ];
    const state = viewWith(bodies);
    const before = Object.fromEntries(bodies.map(({ id }) => [id, boxIn(state, id).min.y]));
    pullPartsApart(state, 100, "z", () => [["low", "high", "hole", "hidden"], ["elsewhere"]]);
    const up = withPartsApart(state, () => Object.fromEntries(bodies.map(({ id }) => [id, boxIn(state, id).min.y - before[id]])));
    expect(up.high).toBeGreaterThan(0);
    expect(up.hole).toBeCloseTo(up.high, 5);
    expect([up.low, up.hidden, up.elsewhere]).toEqual([0, 0, 0]);
  });

  it("does not push what stands on one build plate away from what stands on the next", () => {
    const bodies = [0, 220].flatMap((x) => [{ id: `low-${x}`, boxes: [[x, 0, 0, x + 10, 10, 10]] as Boxes }, { id: `high-${x}`, boxes: [[x, 10, 0, x + 10, 20, 10]] as Boxes }]);
    const state = viewWith(bodies);
    const plates = () => [["low-0", "high-0"], ["low-220", "high-220"]];
    const sideways = () => withPartsApart(state, () => bodies.map(({ id }) => boxIn(state, id).min.x));
    pullPartsApart(state, 100, "all");
    expect(sideways()[2]).toBeGreaterThan(230);
    pullPartsApart(state, 100, "all", plates);
    expect(sideways()[2]).toBeCloseTo(220, 6);
    expect(pullPartsApart(state, 100, "z", plates)).toBe(true);
    const up = withPartsApart(state, () => bodies.map(({ id }) => boxIn(state, id).min.y));
    expect(up[1]).toBeGreaterThan(10);
    expect(up[3]).toBeCloseTo(up[1], 6);
  });

  it("works the parts out again when a body comes later", () => {
    const state = viewWith([{ id: "low", boxes: [[0, 0, 0, 10, 10, 10]] }, { id: "high", boxes: [[0, 10, 0, 10, 20, 10]] }]);
    pullPartsApart(state, 100, "z");
    const before = withPartsApart(state, () => boxIn(state, "high").min.y);
    (state.shapeRecords.get("low")!.object.children[0] as THREE.Mesh).geometry = geometryOf([[0, -3, -5, 10, 30, 5]]);
    expect(withPartsApart(state, () => boxIn(state, "high").min.y)).not.toBeCloseTo(before, 1);
  });

  it("keeps the order and leaves the design alone in 200 designs of loose parts", () => {
    let seed = 3129;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const axes = { x: ["x", 1], y: ["z", -1], z: ["y", 1] } as const;
    let moved = 0;
    for (let design = 0; design < 200; design += 1) {
      const boxes: THREE.Box3[] = [];
      const wanted = 2 + Math.floor(random() * 24);
      for (let attempt = 0; attempt < 400 && boxes.length < wanted; attempt += 1) {
        const min = new THREE.Vector3(random() * 80 - 40, random() * 60, random() * 80 - 40);
        const box = new THREE.Box3(min, min.clone().add(new THREE.Vector3(2 + random() * 40, 1 + random() * 20, 2 + random() * 40)));
        if (!boxes.some((other) => other.intersectsBox(box))) boxes.push(box);
      }
      const bodies = boxes.map(({ min, max }, index) => ({ id: `part-${index}`, boxes: [[min.x, min.y, min.z, max.x, max.y, max.z]] as Boxes }));
      // Some of them hang in a bundle, which goes apart too.
      const held = random() < 0.3 ? bodies.splice(0, Math.floor(bodies.length / 2)) : [];
      const state = viewWith([...bodies.map((body) => ({ ...body, turn: random() * 3 })), ...(held.length ? [{ id: "bundle", boxes: [], children: held, turn: random() * 3 }] : [])]);
      const boxesNow = () => boxes.map((_, index) => {
        let found = state.shapeRecords.get(`part-${index}`)?.object ?? null;
        if (!found) state.scene.traverse((object) => { if (object.userData.groupChildId === `part-${index}`) found = object; });
        return new THREE.Box3().setFromObject(found!, true);
      });
      const before = everyMatrix(state);
      const start = boxesNow();
      for (const direction of EXPLODED_DIRECTIONS) {
        pullPartsApart(state, 0, direction);
        expect(withPartsApart(state, () => everyMatrix(state))).toEqual(before);
        for (const percent of [100, 200]) {
          if (pullPartsApart(state, percent, direction)) moved += 1;
          const apart = withPartsApart(state, boxesNow);
          for (let a = 0; a < apart.length; a += 1) for (let b = a + 1; b < apart.length; b += 1) {
            // A hair less than the boxes, for the rounding of the points on the graphics card.
            expect(apart[a].clone().expandByScalar(-1e-3).intersectsBox(apart[b])).toBe(false);
          }
          if (direction === "all") continue;
          const [axis, sign] = axes[direction];
          const low = (box: THREE.Box3) => (sign === 1 ? box.min[axis] : -box.max[axis]);
          const high = (box: THREE.Box3) => (sign === 1 ? box.max[axis] : -box.min[axis]);
          const lowest = start.reduce((best, box, index) => (low(box) < low(start[best]) ? index : best), 0);
          expect(apart[lowest].min.distanceTo(start[lowest].min)).toBeLessThan(1e-3);
          for (let a = 0; a < apart.length; a += 1) for (let b = 0; b < apart.length; b += 1) {
            const meet = (["x", "y", "z"] as const).every((other) => other === axis || Math.min(start[a].max[other], start[b].max[other]) - Math.max(start[a].min[other], start[b].min[other]) > 0.01);
            if (a !== b && meet && low(start[a]) >= high(start[b])) expect(low(apart[a])).toBeGreaterThan(high(apart[b]));
          }
        }
      }
      partsTogether(state);
      expect(withPartsApart(state, () => everyMatrix(state))).toEqual(before);
    }
    expect(moved).toBeGreaterThan(1200);
  }, 60_000);

  it("lets the view go along and come back with the slider", () => {
    const state = viewWith(Object.entries(CASE).map(([id, boxes]) => ({ id, boxes })));
    const way = () => state.camera.position.clone().sub(state.controls.target);
    const [start, side] = [state.camera.position.clone(), way().normalize()];
    const distance = way().length();
    pullPartsApart(state, 80, "z");
    expect(way().normalize().distanceTo(side)).toBeLessThan(1e-9);
    expect(way().length()).toBeGreaterThan(distance);
    pullPartsApart(state, 200, "all");
    pullPartsApart(state, 0, "all");
    expect(state.camera.position.distanceTo(start)).toBeLessThan(1e-6);
  });

  it("shows the parts uncut without asking for the shaders again", () => {
    const state = viewWith(Object.entries(CASE).map(([id, boxes]) => ({ id, boxes })));
    const cut = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
    const lower = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)];
    const face = new THREE.Group();
    Object.assign(state, { sectionPlane: cut, sectionCapGroup: face });
    Object.assign(state.renderer, { clippingPlanes: lower, localClippingEnabled: true });
    const materials: THREE.Material[] = [];
    state.shapeLayer.traverse((object) => { if (object instanceof THREE.Mesh) materials.push(object.material as THREE.Material); });
    for (const material of materials) material.clippingPlanes = [cut];
    const versions = materials.map((material) => material.version);
    pullPartsApart(state, 100, "z");
    state.needsRender = false;
    for (let frame = 0; frame < 3; frame += 1) {
      withPartsApart(state, () => {
        expect([state.sectionPlane, state.renderer.clippingPlanes, state.renderer.localClippingEnabled, face.visible]).toEqual([null, [], false, false]);
      });
    }
    expect(() => withPartsApart(state, () => { throw new Error("lost"); })).toThrow("lost");
    expect(state.sectionPlane).toBe(cut);
    expect(state.renderer.clippingPlanes).toBe(lower);
    expect([state.renderer.localClippingEnabled, face.visible]).toEqual([true, true]);
    expect(materials.map((material) => material.version)).toEqual(versions);
    // Nor does one frame ask for the next.
    expect(state.needsRender).toBe(false);
  });

  it("leaves out the layer looked at and the overhang stripes, which belong to where the parts stand", () => {
    const state = viewWith(Object.entries(CASE).map(([id, boxes]) => ({ id, boxes })));
    const layer = new THREE.Group();
    layer.name = "LayerView";
    state.scene.add(layer);
    overhangUniforms.uOverhangOn.value = 1;
    try {
      const shown = () => [layer.visible, state.flushHatchLayer.visible, overhangUniforms.uOverhangOn.value];
      pullPartsApart(state, 100, "z");
      expect(withPartsApart(state, shown)).toEqual([false, false, 0]);
      expect(shown()).toEqual([true, true, 1]);
      pullPartsApart(state, 0, "z");
      expect(withPartsApart(state, shown)).toEqual([true, true, 1]);
    } finally {
      overhangUniforms.uOverhangOn.value = 0;
    }
  });

  it("leaves a see-through body its cut when the plate is shown", () => {
    const state = viewWith(Object.entries(CASE).map(([id, boxes]) => ({ id, boxes })));
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial());
    plate.name = "WorkplaneBase";
    plate.rotation.x = -Math.PI / 2;
    plate.position.y = 10;
    state.scene.add(plate);
    const cut = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
    const glass = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.4, clippingPlanes: [cut] });
    state.shapeLayer.traverse((object) => { if (object instanceof THREE.Mesh) object.material = glass; });
    state.scene.updateMatrixWorld(true);
    let children = 0;
    Object.assign(state, { sectionPlane: cut });
    Object.assign(state.renderer, { localClippingEnabled: true, getSize: (size: THREE.Vector2) => size.set(300, 200), render: (scene: THREE.Scene) => { children = scene.children.length; } });
    const drawn = () => { renderFrame({ ...state, shapeRecords: new Map() } as ThreeState); return children - state.scene.children.length; };
    // Together it is drawn in two halves, cut at the plate; apart it is not.
    expect(drawn()).toBeGreaterThan(0);
    pullPartsApart(state, 100, "z");
    expect(withPartsApart(state, drawn)).toBe(0);
    expect(glass.clippingPlanes).toEqual([cut]);
  });

  it("keeps the parts of a film where they were when it began", () => {
    const state = viewWith(Object.entries(CASE).map(([id, boxes]) => ({ id, boxes })));
    const together = boxIn(state, "lid").min.y;
    pullPartsApart(state, 100, "z");
    const film = { ...state.partsApart! };
    const begun = withPartsApart(state, () => boxIn(state, "lid").min.y, film);
    pullPartsApart(state, 200, "all");
    expect(withPartsApart(state, () => boxIn(state, "lid").min.y, film)).toBe(begun);
    expect(withPartsApart(state, () => boxIn(state, "lid").min.y)).not.toBeCloseTo(begun, 1);
    partsTogether(state);
    expect(withPartsApart(state, () => boxIn(state, "lid").min.y, film)).toBe(begun);
    // One begun with the parts together stays so.
    pullPartsApart(state, 100, "z");
    expect(withPartsApart(state, () => boxIn(state, "lid").min.y, null)).toBe(together);
  });
});

describe("the slider", () => {
  afterEach(() => setExplodedView(TOGETHER));

  it("stays between nothing and the most, and tells of a change only", () => {
    const heard = vi.fn();
    const stop = subscribeToExplodedView(heard);
    setExplodedView({ percent: 0 });
    expect(heard).not.toHaveBeenCalled();
    setExplodedView({ percent: 900 });
    expect(getExplodedView().percent).toBe(EXPLODED_MOST);
    setExplodedView({ percent: Number.NaN, still: true });
    expect(getExplodedView()).toEqual({ percent: EXPLODED_MOST, direction: "z", still: true });
    setExplodedView({ percent: -3 });
    expect(getExplodedView()).toEqual(TOGETHER);
    stop();
    setExplodedView({ percent: 5 });
    expect(heard).toHaveBeenCalledTimes(3);
  });
});
