import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createShapeObject, updateShapeObjectTransform } from "@/components/workplane/viewportShapeObjects";
import { aimPickRay, firstShapeHit, RENDER_LAYER_SHAPES } from "@/components/workplane/viewportPicking";
import { tapeCentresNear, tapePathCache } from "@/components/workplane/viewportTape";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { planarFaceCentre } from "@/lib/faceCentre";
import type { WorkplaneShape } from "@/types/layerling";

const SIZE = 800;

function makeState(
  shapes: WorkplaneShape[],
  camera: THREE.Camera,
  selectedIds = new Set<string>(),
  sectionPlane: THREE.Plane | null = null,
) {
  const shapeLayer = new THREE.Group();
  const shapeRecords = new Map<string, { object: THREE.Group; shape: WorkplaneShape }>();
  shapes.forEach((shape) => {
    const object = createShapeObject(shape, selectedIds.has(shape.id));
    shapeLayer.add(object);
    shapeRecords.set(shape.id, { object, shape });
  });
  shapeLayer.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  return {
    renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: SIZE, height: SIZE }) }, clippingPlanes: [] },
    pointer: new THREE.Vector2(),
    raycaster: new THREE.Raycaster(),
    camera,
    scene: new THREE.Scene(),
    shapeLayer,
    shapeRecords,
    sectionPlane,
  } as unknown as ThreeState;
}

function screenOf(state: ThreeState, point: THREE.Vector3) {
  const projected = point.clone().project(state.camera);
  return { x: ((projected.x + 1) / 2) * SIZE, y: ((1 - projected.y) / 2) * SIZE };
}

function plateWithHoleShape(
  id: string,
  opts: { x?: number; z?: number; elevation?: number; holeR?: number; thickness?: number; size?: number; rotX?: number; rotY?: number; rotZ?: number } = {},
): WorkplaneShape {
  const size = opts.size ?? 60;
  const half = size / 2;
  const thickness = opts.thickness ?? 6;
  const holeR = opts.holeR ?? 6;
  const outline = new THREE.Shape([
    new THREE.Vector2(-half, -half),
    new THREE.Vector2(half, -half),
    new THREE.Vector2(half, half),
    new THREE.Vector2(-half, half),
  ]);
  const hole = new THREE.Path();
  hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
  outline.holes.push(hole);
  const geom = new THREE.ExtrudeGeometry(outline, { depth: thickness, bevelEnabled: false, curveSegments: 32 }).rotateX(-Math.PI / 2);
  const positions = Array.from(geom.getAttribute("position").array);
  return {
    id,
    name: id,
    kind: "mesh",
    color: "#d41721",
    x: opts.x ?? 0,
    z: opts.z ?? 0,
    elevation: opts.elevation ?? 0,
    size,
    width: size,
    depth: size,
    height: thickness,
    rotation: opts.rotY ?? 0,
    rotationX: opts.rotX ?? 0,
    rotationZ: opts.rotZ ?? 0,
    importedMesh: { positions, baseWidth: size, baseDepth: size, baseHeight: thickness, triangleCount: positions.length / 9, sourceFormat: "json" },
  } as WorkplaneShape;
}

function cupShape(
  id: string,
  opts: { outerR?: number; innerR?: number; floorY?: number; height?: number } = {},
): WorkplaneShape {
  const outerR = opts.outerR ?? 20;
  const innerR = opts.innerR ?? 16;
  const floorY = opts.floorY ?? 2;
  const height = opts.height ?? 30;
  const profile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(outerR, 0),
    new THREE.Vector2(outerR, height),
    new THREE.Vector2(innerR, height),
    new THREE.Vector2(innerR, floorY),
    new THREE.Vector2(0, floorY),
  ];
  const indexed = new THREE.LatheGeometry(profile, 32);
  const geom = indexed.toNonIndexed();
  indexed.dispose();
  const positions = Array.from(geom.getAttribute("position").array);
  geom.dispose();
  const size = outerR * 2;
  return {
    id,
    name: id,
    kind: "mesh",
    color: "#1a73e8",
    x: 0,
    z: 0,
    elevation: 0,
    size,
    width: size,
    depth: size,
    height,
    rotation: 0,
    importedMesh: { positions, baseWidth: size, baseDepth: size, baseHeight: height, triangleCount: positions.length / 9, sourceFormat: "json" },
  } as WorkplaneShape;
}

function squarePocketShape(
  id: string,
  opts: { outerHalf?: number; innerHalf?: number; floorY?: number; height?: number } = {},
): WorkplaneShape {
  const outerHalf = opts.outerHalf ?? 22;
  const innerHalf = opts.innerHalf ?? 16;
  const floorY = opts.floorY ?? 2;
  const height = opts.height ?? 30;
  const wallOutline = new THREE.Shape([
    new THREE.Vector2(-outerHalf, -outerHalf),
    new THREE.Vector2(outerHalf, -outerHalf),
    new THREE.Vector2(outerHalf, outerHalf),
    new THREE.Vector2(-outerHalf, outerHalf),
  ]);
  const cavity = new THREE.Path([
    new THREE.Vector2(-innerHalf, -innerHalf),
    new THREE.Vector2(-innerHalf, innerHalf),
    new THREE.Vector2(innerHalf, innerHalf),
    new THREE.Vector2(innerHalf, -innerHalf),
  ]);
  wallOutline.holes.push(cavity);
  const walls = new THREE.ExtrudeGeometry(wallOutline, { depth: height - floorY, bevelEnabled: false })
    .rotateX(-Math.PI / 2)
    .translate(0, floorY, 0);
  const baseOutline = new THREE.Shape([
    new THREE.Vector2(-outerHalf, -outerHalf),
    new THREE.Vector2(outerHalf, -outerHalf),
    new THREE.Vector2(outerHalf, outerHalf),
    new THREE.Vector2(-outerHalf, outerHalf),
  ]);
  const base = new THREE.ExtrudeGeometry(baseOutline, { depth: floorY, bevelEnabled: false }).rotateX(-Math.PI / 2);
  const positions = [
    ...Array.from(walls.getAttribute("position").array),
    ...Array.from(base.getAttribute("position").array),
  ];
  walls.dispose();
  base.dispose();
  const size = outerHalf * 2;
  return {
    id,
    name: id,
    kind: "mesh",
    color: "#1a73e8",
    x: 0,
    z: 0,
    elevation: 0,
    size,
    width: size,
    depth: size,
    height,
    rotation: 0,
    importedMesh: { positions, baseWidth: size, baseDepth: size, baseHeight: height, triangleCount: positions.length / 9, sourceFormat: "json" },
  } as WorkplaneShape;
}

describe("Audit gp26-01: hole-centre placement snap (#2926)", () => {
  it("ignores solid cylinder 'circle' rims (top, midair outside, transparent bottom, and pin next to a hole)", () => {
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 2000);
    camera.position.set(0, 320, 400);
    camera.lookAt(0, 10, 0);

    // 1. Solid rotated cylinder: top face & midair beside it must NOT snap as a hole.
    const cyl = {
      id: "cyl", name: "Cyl", kind: "cylinder", color: "#1a73e8",
      x: 0, z: 0, elevation: 0, size: 6, width: 6, depth: 6, height: 20, rotation: 45, sides: 32,
    } as WorkplaneShape;
    const stateCyl = makeState([cyl], camera);
    const top = screenOf(stateCyl, new THREE.Vector3(0, 20, 0));
    const edge = screenOf(stateCyl, new THREE.Vector3(3, 20, 0));
    const rPx = Math.hypot(edge.x - top.x, edge.y - top.y);
    expect(tapeCentresNear(stateCyl, ["cyl"], top.x, top.y, true, true, { holesOnly: true }).snap).toBeNull();
    expect(tapeCentresNear(stateCyl, ["cyl"], top.x + rPx + 4, top.y, true, true, { holesOnly: true }).snap).toBeNull();

    // 2. Transparent cylinder (Ctrl+T) / loose hole: back-facing bottom rim must NOT snap.
    const tcyl = { ...cyl, id: "tcyl", transparent: true, width: 20, depth: 20, size: 20 } as WorkplaneShape;
    const closeCam = new THREE.PerspectiveCamera(35, 1, 0.1, 2000);
    closeCam.position.set(0, 120, 160);
    closeCam.lookAt(0, 10, 0);
    const stateT = makeState([tcyl], closeCam);
    const bot = screenOf(stateT, new THREE.Vector3(0, 0, 0));
    expect(tapeCentresNear(stateT, ["tcyl"], bot.x, bot.y, true, true, { holesOnly: true }).snap).toBeNull();

    // 3. Solid pin next to a real hole must NOT steal the snap from the hole.
    const plate = plateWithHoleShape("plate", { x: 0, z: 0, holeR: 5, size: 60, thickness: 6 });
    const pin = {
      id: "pin", name: "Pin", kind: "cylinder", color: "#1a73e8",
      x: 8, z: 0, elevation: 6, size: 4, width: 4, depth: 4, height: 4, rotation: 0, sides: 32,
    } as WorkplaneShape;
    const stateBoth = makeState([plate, pin], camera);
    const holeS = screenOf(stateBoth, new THREE.Vector3(0, 6, 0));
    const pinS = screenOf(stateBoth, new THREE.Vector3(8, 10, 0));
    const px = holeS.x + (pinS.x - holeS.x) * 0.6;
    const picked = tapeCentresNear(stateBoth, ["plate", "pin"], px, holeS.y, true, true, { holesOnly: true }).snap?.candidate;
    expect(picked?.attachment?.shapeId).toBe("plate");
    expect(picked?.centre).toBe("hole");

    // 4. Positive control: a tube's inner bore still snaps as a hole.
    const tube = {
      id: "tube", name: "Tube", kind: "tube", color: "#d41721",
      x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, wallThickness: 3, sides: 32,
    } as WorkplaneShape;
    const stateTube = makeState([tube], closeCam);
    const tubeTop = screenOf(stateTube, new THREE.Vector3(0, 10, 0));
    const tubeSpot = tapeCentresNear(stateTube, ["tube"], tubeTop.x + 2, tubeTop.y - 2, true, true, { holesOnly: true }).snap?.candidate;
    expect(tubeSpot?.centre).toBe("hole");
    expect(tubeSpot?.y).toBeCloseTo(10, 4);
  });

  it("ignores edge-on hole rims viewed along their plane (top view of a side hole)", () => {
    const wallWithHole = plateWithHoleShape("wallHole", { x: 0, z: 0, elevation: 0, holeR: 6, thickness: 20, size: 40, rotX: 90 });

    // Orthographic top view: normal is (0, 0, ±1), sight is (0, -1, 0) -> dot === 0.
    const ortho = new THREE.OrthographicCamera(-60, 60, 60, -60, 0.1, 2000);
    ortho.position.set(0, 200, 0);
    ortho.up.set(0, 0, -1);
    ortho.lookAt(0, 0, 0);
    const stateOrtho = makeState([wallWithHole], ortho);
    const box = new THREE.Box3().setFromObject(stateOrtho.shapeRecords.get("wallHole")!.object);
    const rimPos = new THREE.Vector3(0, (box.min.y + box.max.y) / 2, box.max.z);
    const atOrtho = screenOf(stateOrtho, rimPos);
    expect(tapeCentresNear(stateOrtho, ["wallHole"], atOrtho.x, atOrtho.y, true, true, { holesOnly: true }).snap).toBeNull();

    // Near-top perspective (~0.15° off edge-on) must also reject the invisible rim.
    const persp = new THREE.PerspectiveCamera(35, 1, 0.1, 2000);
    persp.position.set(0, 200, box.max.z + 0.5);
    persp.lookAt(0, 20, 0);
    const statePersp = makeState([wallWithHole], persp);
    const atPersp = screenOf(statePersp, rimPos);
    expect(tapeCentresNear(statePersp, ["wallHole"], atPersp.x, atPersp.y, true, true, { holesOnly: true }).snap).toBeNull();

    // Positive control: viewed at 15° off edge-on, the hole IS visible and snaps.
    const tiltedCam = new THREE.PerspectiveCamera(35, 1, 0.1, 2000);
    tiltedCam.position.set(0, 10 + 180 * Math.cos(THREE.MathUtils.degToRad(15)), box.max.z + 180 * Math.sin(THREE.MathUtils.degToRad(15)));
    tiltedCam.lookAt(0, 10, box.max.z);
    const stateTilted = makeState([wallWithHole], tiltedCam);
    const atTilted = screenOf(stateTilted, rimPos);
    expect(tapeCentresNear(stateTilted, ["wallHole"], atTilted.x, atTilted.y, true, true, { holesOnly: true }).snap?.candidate.centre).toBe("hole");
  });

  it("does not let an opaque reference image plate or preview occlude a hole underneath it", () => {
    const plate = plateWithHoleShape("plate", { x: 0, z: 0, elevation: 0, holeR: 6, thickness: 6 });
    const refImg: WorkplaneShape = {
      id: "refimg", name: "Ref", kind: "box", color: "#ffffff",
      x: 0, z: 0, elevation: 10, size: 40, width: 40, depth: 40, height: 0.4, rotation: 0,
      imagePlate: { dataUrl: "", aspect: 1, opacity: 1 },
    };
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 2000);
    camera.position.set(0, 140, 60);
    camera.lookAt(0, 3, 0);
    const state = makeState([plate, refImg], camera);
    const atHole = screenOf(state, new THREE.Vector3(0, 6, 0));

    const spot = tapeCentresNear(state, ["plate"], atHole.x, atHole.y, true, true, {
      holesOnly: true,
      ignoreOcclusion: new Set(["refimg"]),
    }).snap?.candidate;
    expect(spot?.centre).toBe("hole");
    expect(spot?.attachment?.shapeId).toBe("plate");
  });

  it("wires holesOnly, ignoreOcclusion, and centre === 'hole' in pickPlacementSurface while preserving e86c8cb80", () => {
    const source = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"),
      "utf8",
    );
    const anchor = source.indexOf("const pickPlacementSurface = useCallback(");
    expect(anchor).toBeGreaterThan(-1);
    const body = source.slice(anchor, source.indexOf("const hit = firstShapeHit(", anchor));
    expect(body).toContain("holesOnly: true");
    expect(body).toContain("ignoreOcclusion");
    expect(body).toContain('spot.centre === "hole"');
    // Choices from e86c8cb80 remain intact:
    expect(body).toContain("!shape.previewOnly");
    expect(body).toContain("aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES)");
    expect(body).toContain("state.camera instanceof THREE.PerspectiveCamera");
  });

  it("does not drop a visible hole behind 4 hidden rims or closed polygon/cylinder rims", () => {
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 2000);
    camera.position.set(0, 200, 0);
    camera.up.set(0, 0, -1);
    camera.lookAt(0, 0, 0);

    // 4 hidden rims (two stacked plates with holes behind an opaque wall) slightly closer to the pointer than the front hole.
    const plate = plateWithHoleShape("plate", { x: 0, z: 0, elevation: 10, holeR: 6, size: 60, thickness: 4 });
    const wall = {
      id: "wall", name: "Wall", kind: "box", color: "#555555",
      x: 0, z: 0, elevation: 6, size: 60, width: 60, depth: 60, height: 2, rotation: 0,
    } as WorkplaneShape;
    const back1 = plateWithHoleShape("back1", { x: 0.5, z: 0, elevation: 0, holeR: 5, thickness: 2 });
    const back2 = plateWithHoleShape("back2", { x: 0.5, z: 0, elevation: 3, holeR: 5, thickness: 2 });
    const stateHidden = makeState([plate, wall, back1, back2], camera);
    const backScreen = screenOf(stateHidden, new THREE.Vector3(0.5, 5, 0));
    const foundHidden = tapeCentresNear(stateHidden, ["plate", "wall", "back1", "back2"], backScreen.x, backScreen.y, true, true, { holesOnly: true }).snap?.candidate;
    expect(foundHidden?.attachment?.shapeId).toBe("plate");
    expect(foundHidden?.centre).toBe("hole");
    expect(foundHidden?.y).toBeCloseTo(14, 4);

    // Also in tape measure mode (rimsOnly = false): visible hole must still be offered.
    const tapeFound = tapeCentresNear(stateHidden, ["plate", "wall", "back1", "back2"], backScreen.x, backScreen.y, true, false).snap?.candidate;
    expect(tapeFound?.attachment?.shapeId).toBe("plate");
    expect(tapeFound?.centre).toBe("hole");

    // 2 plain cubes (4 closed square polygons) stacked under a plate with a hole.
    const cube1 = { id: "c1", name: "C1", kind: "box", color: "#888888", x: 0.5, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0 } as WorkplaneShape;
    const cube2 = { id: "c2", name: "C2", kind: "box", color: "#888888", x: 0.5, z: 0, elevation: 22, size: 20, width: 20, depth: 20, height: 20, rotation: 0 } as WorkplaneShape;
    const topPlate = plateWithHoleShape("top", { x: 0, z: 0, elevation: 44, holeR: 6, thickness: 4 });
    const stateCubes = makeState([cube1, cube2, topPlate], camera);
    const pt = screenOf(stateCubes, new THREE.Vector3(0.5, 48, 0));
    const foundOverCubes = tapeCentresNear(stateCubes, ["c1", "c2", "top"], pt.x, pt.y, true, true, { holesOnly: true }).snap?.candidate;
    expect(foundOverCubes?.attachment?.shapeId).toBe("top");
    expect(foundOverCubes?.centre).toBe("hole");
    expect(foundOverCubes?.y).toBeCloseTo(48, 4);
  });

  it("finds hexagon and split-arc circular holes on selected exact bodies with cadDisplayEdges", () => {
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 2000);
    camera.position.set(0, 140, 60);
    camera.lookAt(0, 3, 0);

    // 1. Hexagonal hole: 6 separate 2-vertex cadDisplayEdges on top and bottom.
    const hexOutline = new THREE.Shape([
      new THREE.Vector2(-30, -30),
      new THREE.Vector2(30, -30),
      new THREE.Vector2(30, 30),
      new THREE.Vector2(-30, 30),
    ]);
    const hex = new THREE.Path();
    for (let i = 0; i <= 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      if (i === 0) hex.moveTo(8 * Math.cos(a), 8 * Math.sin(a));
      else hex.lineTo(8 * Math.cos(a), 8 * Math.sin(a));
    }
    hexOutline.holes.push(hex);
    const hexGeom = new THREE.ExtrudeGeometry(hexOutline, { depth: 6, bevelEnabled: false }).rotateX(-Math.PI / 2);
    const hexPositions = Array.from(hexGeom.getAttribute("position").array);
    const hexEdges: Array<{ id: number; points: number[] }> = [];
    let eid = 1;
    for (const y of [0, 6]) {
      for (let i = 0; i < 6; i += 1) {
        const a1 = (i / 6) * Math.PI * 2;
        const a2 = ((i + 1) / 6) * Math.PI * 2;
        hexEdges.push({ id: eid++, points: [8 * Math.cos(a1), y, -8 * Math.sin(a1), 8 * Math.cos(a2), y, -8 * Math.sin(a2)] });
      }
    }
    const hexPlate = {
      id: "hexPlate", name: "HexPlate", kind: "mesh", color: "#d41721",
      x: 0, z: 0, elevation: 0, size: 60, width: 60, depth: 60, height: 6, rotation: 0,
      importedMesh: { positions: hexPositions, baseWidth: 60, baseDepth: 60, baseHeight: 6, triangleCount: hexPositions.length / 9, sourceFormat: "json" },
      cadDisplayEdges: hexEdges,
      cadDisplayEdgesVersion: 2 as const,
    } as WorkplaneShape;

    const stateHexSel = makeState([hexPlate], camera, new Set(["hexPlate"]));
    const atTop = screenOf(stateHexSel, new THREE.Vector3(0, 6, 0));
    const hexSpot = tapeCentresNear(stateHexSel, ["hexPlate"], atTop.x, atTop.y, true, true, { holesOnly: true }).snap?.candidate;
    expect(hexSpot?.centre).toBe("hole");
    expect(hexSpot?.y).toBeCloseTo(6, 4);

    // 2. Circular hole split into two 180-degree cadDisplayEdge arcs.
    const roundPlate = plateWithHoleShape("splitCircle", { x: 0, z: 0, elevation: 0, holeR: 6, thickness: 6 });
    const arcPoints = (y: number, start: number, end: number) => {
      const pts: number[] = [];
      for (let s = 0; s <= 16; s += 1) {
        const a = start + ((end - start) * s) / 16;
        pts.push(6 * Math.cos(a), y, 6 * Math.sin(a));
      }
      return pts;
    };
    const splitShape = {
      ...roundPlate,
      cadDisplayEdges: [
        { id: 1, points: arcPoints(6, 0, Math.PI) },
        { id: 2, points: arcPoints(6, Math.PI, Math.PI * 2) },
        { id: 3, points: arcPoints(0, 0, Math.PI) },
        { id: 4, points: arcPoints(0, Math.PI, Math.PI * 2) },
      ],
      cadDisplayEdgesVersion: 2 as const,
    } as WorkplaneShape;
    const stateSplitSel = makeState([splitShape], camera, new Set(["splitCircle"]));
    const splitSpot = tapeCentresNear(stateSplitSel, ["splitCircle"], atTop.x, atTop.y, true, true, { holesOnly: true }).snap?.candidate;
    expect(splitSpot?.centre).toBe("hole");
    expect(splitSpot?.y).toBeCloseTo(6, 4);

    // 3. Positive control: full-circle single cadDisplayEdge still works when selected.
    const fullCircleShape = {
      ...roundPlate,
      id: "fullCircle",
      cadDisplayEdges: [
        { id: 1, points: arcPoints(6, 0, Math.PI * 2) },
        { id: 2, points: arcPoints(0, 0, Math.PI * 2) },
      ],
      cadDisplayEdgesVersion: 2 as const,
    } as WorkplaneShape;
    const stateFullSel = makeState([fullCircleShape], camera, new Set(["fullCircle"]));
    const fullSpot = tapeCentresNear(stateFullSel, ["fullCircle"], atTop.x, atTop.y, true, true, { holesOnly: true }).snap?.candidate;
    expect(fullSpot?.centre).toBe("hole");
    expect(fullSpot?.y).toBeCloseTo(6, 4);
  });

  it("snaps inside a large hole opening when insideOpening is true ('always' drop), without leaking onto the face or through a lid", () => {
    const plate = plateWithHoleShape("plate", { x: 0, z: 0, elevation: 0, holeR: 15, size: 80, thickness: 6 });
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 2000);
    camera.position.set(0, 140, 60);
    camera.lookAt(0, 3, 0);
    const state = makeState([plate], camera);
    const c = screenOf(state, new THREE.Vector3(0, 6, 0));
    const e = screenOf(state, new THREE.Vector3(15, 6, 0));
    const rPx = Math.hypot(e.x - c.x, e.y - c.y);
    expect(rPx).toBeGreaterThan(50);

    // 1. Inside the opening, far beyond 14 px reach (~65 px from centre):
    //    "near" (insideOpening: false) must NOT snap; "always" (insideOpening: true) MUST snap to top rim (y=6).
    const insideX = c.x + rPx * 0.5;
    expect(tapeCentresNear(state, ["plate"], insideX, c.y, true, true, { holesOnly: true }).snap).toBeNull();
    const dropInside = tapeCentresNear(state, ["plate"], insideX, c.y, true, true, { holesOnly: true, insideOpening: true }).snap?.candidate;
    expect(dropInside?.centre).toBe("hole");
    expect(dropInside?.y).toBeCloseTo(6, 4);

    // 2. Outside the opening on the surrounding top face: must NOT snap to the hole even with insideOpening: true.
    const outsideX = c.x + rPx + 8;
    expect(tapeCentresNear(state, ["plate"], outsideX, c.y, true, true, { holesOnly: true, insideOpening: true }).snap).toBeNull();

    // 3. An opaque lid covering the right side of the hole (x >= 5): dropping on the lid must NOT snap through to the hole.
    const lid = {
      id: "lid", name: "Lid", kind: "box", color: "#1a73e8",
      x: 20, z: 0, elevation: 8, size: 30, width: 30, depth: 30, height: 4, rotation: 0,
    } as WorkplaneShape;
    const stateWithLid = makeState([plate, lid], camera);
    const onLid = screenOf(stateWithLid, new THREE.Vector3(10, 12, 0));
    expect(tapeCentresNear(stateWithLid, ["plate", "lid"], onLid.x, onLid.y, true, true, { holesOnly: true, insideOpening: true }).snap).toBeNull();

    // 4. Section plane cutting vertically at x <= 0: dropping on the cut-away half (x > 0) must NOT snap, kept half (x < 0) DOES snap.
    const section = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
    const stateSec = makeState([plate], camera, new Set(), section);
    const cutSide = screenOf(stateSec, new THREE.Vector3(8, 6, 0));
    const keptSide = screenOf(stateSec, new THREE.Vector3(-8, 6, 0));
    expect(tapeCentresNear(stateSec, ["plate"], cutSide.x, cutSide.y, true, true, { holesOnly: true, insideOpening: true }).snap).toBeNull();
    expect(tapeCentresNear(stateSec, ["plate"], keptSide.x, keptSide.y, true, true, { holesOnly: true, insideOpening: true }).snap?.candidate.y).toBeCloseTo(6, 4);
  });

  it("does not snap insideOpening to a blind cup or square pocket mouth, so drops on the floor land on the floor (while keeping 14 px mouth reach)", () => {
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 2000);
    camera.position.set(0, 140, 60);
    camera.lookAt(0, 15, 0);

    // 1. Round cup: floor at y=2, mouth at y=30.
    const cup = cupShape("cup", { outerR: 20, innerR: 16, floorY: 2, height: 30 });
    const cupState = makeState([cup], camera);
    const mouthScreen = screenOf(cupState, new THREE.Vector3(0, 30, 0));
    const floorCenterScreen = screenOf(cupState, new THREE.Vector3(0, 2, 0));
    const floorOffCenterScreen = screenOf(cupState, new THREE.Vector3(6, 2, 0));
    // Verify the test geometry separates floor from mouth well beyond 14 px.
    expect(Math.hypot(floorCenterScreen.x - mouthScreen.x, floorCenterScreen.y - mouthScreen.y)).toBeGreaterThan(25);

    // Drop on the cup floor centre: must NOT snap to mouth at y=30; fallback surface hit lands on the floor at y=2.
    expect(tapeCentresNear(cupState, ["cup"], floorCenterScreen.x, floorCenterScreen.y, true, true, { holesOnly: true, insideOpening: true }).snap).toBeNull();
    aimPickRay(cupState, floorCenterScreen.x, floorCenterScreen.y, RENDER_LAYER_SHAPES);
    const centerHit = firstShapeHit(cupState, { needsFace: true });
    expect(centerHit?.point.y).toBeCloseTo(2, 3);
    const centerMesh = centerHit!.object as THREE.Mesh<THREE.BufferGeometry>;
    const centerPos = centerMesh.geometry.getAttribute("position");
    const floorFace = planarFaceCentre(centerPos.array, centerMesh.geometry.index?.array ?? null, centerHit!.faceIndex!, 200_000);
    expect(floorFace).not.toBeNull();
    const floorCentreWorld = new THREE.Vector3(...floorFace!.centre).applyMatrix4(centerMesh.matrixWorld);
    expect(floorCentreWorld.y).toBeCloseTo(2, 3);
    expect(Math.hypot(floorCentreWorld.x, floorCentreWorld.z)).toBeLessThan(0.1);

    // Drop off-centre on the cup floor: must NOT snap to mouth at y=30; fallback hit lands on the floor at y=2.
    expect(tapeCentresNear(cupState, ["cup"], floorOffCenterScreen.x, floorOffCenterScreen.y, true, true, { holesOnly: true, insideOpening: true }).snap).toBeNull();
    aimPickRay(cupState, floorOffCenterScreen.x, floorOffCenterScreen.y, RENDER_LAYER_SHAPES);
    const offHit = firstShapeHit(cupState, { needsFace: true });
    expect(offHit?.point.y).toBeCloseTo(2, 3);

    // Drop within 14 px of the cup mouth centre: keeps the 14 px reach as on main.
    const nearMouth = tapeCentresNear(cupState, ["cup"], mouthScreen.x + 5, mouthScreen.y, true, true, { holesOnly: true, insideOpening: true }).snap?.candidate;
    expect(nearMouth?.centre).toBe("hole");
    expect(nearMouth?.y).toBeCloseTo(30, 4);

    // 2. Blind square pocket: floor at y=2, mouth at y=30.
    const pocket = squarePocketShape("pocket", { outerHalf: 22, innerHalf: 16, floorY: 2, height: 30 });
    const pocketState = makeState([pocket], camera);
    const pocketMouth = screenOf(pocketState, new THREE.Vector3(0, 30, 0));
    const pocketFloorCenter = screenOf(pocketState, new THREE.Vector3(0, 2, 0));
    const pocketFloorOff = screenOf(pocketState, new THREE.Vector3(6, 2, 0));
    expect(tapeCentresNear(pocketState, ["pocket"], pocketFloorCenter.x, pocketFloorCenter.y, true, true, { holesOnly: true, insideOpening: true }).snap).toBeNull();
    expect(tapeCentresNear(pocketState, ["pocket"], pocketFloorOff.x, pocketFloorOff.y, true, true, { holesOnly: true, insideOpening: true }).snap).toBeNull();
    const nearPocketMouth = tapeCentresNear(pocketState, ["pocket"], pocketMouth.x + 5, pocketMouth.y, true, true, { holesOnly: true, insideOpening: true }).snap?.candidate;
    expect(nearPocketMouth?.centre).toBe("hole");
    expect(nearPocketMouth?.y).toBeCloseTo(30, 4);
  });

  it("wires insideOpening for faceCentre === 'always' and refreshes cruise ghost when Alt toggles with pointer still", () => {
    const source = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"),
      "utf8",
    );
    const pickAnchor = source.indexOf("const pickPlacementSurface = useCallback(");
    const pickBody = source.slice(pickAnchor, source.indexOf("const hit = firstShapeHit(", pickAnchor));
    expect(pickBody).toContain('insideOpening: faceCentre === "always"');

    const followAnchor = source.indexOf("if (!cruiseAsset && !carryIds?.length) return;");
    expect(followAnchor).toBeGreaterThan(-1);
    const followBody = source.slice(followAnchor, source.indexOf("window.addEventListener(\"keydown\", follow);", followAnchor));
    expect(followBody).toContain('event.key === "Alt"');
    expect(followBody).toContain("cruiseFreeRef.current = event.altKey");
  });

  it("matches snapOnly bit-for-bit across tilted, mirrored, bundled and tiny-mesh scenes and culls distant meshes", () => {
    const tinyTri = [0, 0, 0, 10, 0, 0, 0, 0, 10, 0, 5, 0, 10, 5, 0, 0, 5, 10];
    const tube = {
      id: "tube", name: "Tube", kind: "tube", color: "#d41721",
      x: -15, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, wallThickness: 3, sides: 24,
    } as WorkplaneShape;
    const box = {
      id: "box", name: "Box", kind: "box", color: "#1a73e8",
      x: 15, z: 0, elevation: 0, size: 16, width: 16, depth: 16, height: 10, rotation: 25,
    } as WorkplaneShape;
    const bundle: WorkplaneShape = {
      id: "bundle", name: "Bundle", kind: "box", color: "#d41721",
      x: -55, z: -30, elevation: 4, size: 50, width: 50, depth: 20, height: 10, rotation: 20,
      groupOperation: "bundle", mirrorX: true, groupedShapes: [tube, box],
    };
    const distant = plateWithHoleShape("distant", { x: 400, z: -400, elevation: 0, holeR: 6, thickness: 6 });
    const shapes: WorkplaneShape[] = [
      plateWithHoleShape("p1", { x: 0, z: 0, elevation: 0, holeR: 8, thickness: 6 }),
      plateWithHoleShape("p2", { x: 45, z: 30, elevation: 12, holeR: 5, thickness: 8, rotX: 35, rotZ: -20 }),
      {
        id: "tiny", name: "Tiny", kind: "mesh", color: "#888888",
        x: 75, z: -20, elevation: 0, size: 10, width: 10, depth: 10, height: 5, rotation: 0,
        importedMesh: { positions: tinyTri, baseWidth: 10, baseDepth: 10, baseHeight: 5, triangleCount: 2, sourceFormat: "json" },
      } as WorkplaneShape,
      bundle,
      distant,
    ];
    const ids = shapes.map((s) => s.id);
    const cameras: THREE.Camera[] = [
      (() => { const c = new THREE.PerspectiveCamera(35, 1, 0.1, 2000); c.position.set(60, 170, 150); c.lookAt(0, 5, 0); return c; })(),
      (() => { const c = new THREE.OrthographicCamera(-120, 120, 120, -120, 0.1, 2000); c.position.set(-80, 180, 120); c.lookAt(0, 5, 0); return c; })(),
    ];
    const anchors = [
      new THREE.Vector3(0, 6, 0),
      new THREE.Vector3(45, 16, 30),
      new THREE.Vector3(-40, 14, -30),
    ];

    for (const camera of cameras) {
      const state = makeState(shapes, camera);
      for (const anchor of anchors) {
        const s = screenOf(state, anchor);
        for (const [dx, dy] of [[0, 0], [5, -4], [-11, 8], [15, 0], [30, -25]]) {
          const full = tapeCentresNear(state, ids, s.x + dx, s.y + dy, true, true, { holesOnly: true }).snap?.candidate ?? null;
          const fast = tapeCentresNear(state, ids, s.x + dx, s.y + dy, true, true, { holesOnly: true, snapOnly: true }).snap?.candidate ?? null;
          expect(fast).toEqual(full);
        }
      }
      // Distant plate off-screen must never have its edge paths built while hovering over p1.
      const distantObj = state.shapeRecords.get("distant")!.object;
      let distantCached = false;
      distantObj.traverse((child) => {
        if (child instanceof THREE.Line && tapePathCache.has(child)) distantCached = true;
      });
      expect(distantCached).toBe(false);
    }

    // Moving a culled shape under the pointer immediately finds its hole.
    const moveCam = new THREE.PerspectiveCamera(35, 1, 0.1, 2000);
    moveCam.position.set(0, 150, 120);
    moveCam.lookAt(0, 3, 0);
    const moveState = makeState([distant], moveCam);
    const centerScreen = screenOf(moveState, new THREE.Vector3(0, 6, 0));
    expect(tapeCentresNear(moveState, ["distant"], centerScreen.x, centerScreen.y, true, true, { holesOnly: true, snapOnly: true }).snap).toBeNull();
    updateShapeObjectTransform(moveState.shapeRecords.get("distant")!.object, { ...distant, x: 0, z: 0 });
    const afterMove = tapeCentresNear(moveState, ["distant"], centerScreen.x, centerScreen.y, true, true, { holesOnly: true, snapOnly: true }).snap?.candidate;
    expect(afterMove?.centre).toBe("hole");
    expect(afterMove?.x).toBeCloseTo(0, 4);
    expect(afterMove?.y).toBeCloseTo(6, 4);
  });
});
