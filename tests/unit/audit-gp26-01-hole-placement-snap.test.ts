import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import { tapeCentresNear } from "@/components/workplane/viewportTape";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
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
});
