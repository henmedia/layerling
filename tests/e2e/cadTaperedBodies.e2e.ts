import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as THREE from "three";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileArea, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { createPrismGeometry } from "@/lib/prismGeometry";
import { createBooleanHollowCylinderGeometry } from "@/lib/roundBodyGeometry";
import { roundSideCount } from "@/lib/roundSideCount";
import { createSlotGeometry } from "@/lib/slotGeometry";
import { createStarGeometry } from "@/lib/starGeometry";
import { createHeartGeometry } from "@/lib/heartGeometry";
import { createCrescentGeometry } from "@/lib/crescentGeometry";
import { createHoneycombGeometry } from "@/lib/honeycombGeometry";
import { createWindowFrameGeometry } from "@/lib/windowFrameGeometry";
import { createDovetailGeometry } from "@/lib/dovetailGeometry";
import { createRoundedBoxGeometry } from "@/lib/roundedBoxGeometry";
import { createKnurlGeometry } from "@/lib/knurlGeometry";
import { createSectorGeometry } from "@/lib/sectorGeometry";
import { shapeCylinderSlice } from "@/lib/cylinderAngle";
import { meshForTwist } from "@/lib/heightSlices";
import { shellSolid } from "@/lib/cadShell";
import { deformsAboutOrigin, meshYawDegrees, mirrorSign, shapeExtrudeDeformAt, shapeHasExtrudeDeform, shapeHasTaper, shapeTaperDimensions, shapeTaperScaleAt } from "@/lib/workplaneShapes";

/*
 * Tapered and leaning shapes as ruled lofts between their bottom and top
 * section, against the display mesh that transformMesh deforms vertex by
 * vertex. The mesh builders are the real ones; the dispatch and transformMesh
 * are copied here, as LayerlingEditor.tsx keeps them to itself.
 */

type Vec3 = [number, number, number];

function shape(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: `t-${kind}`, name: kind, kind, x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, color: "#ff8800", ...extra } as WorkplaneShape;
}

function localGeometry(source: WorkplaneShape) {
  const { width, depth, height } = source;
  switch (source.kind) {
    case "box": return new THREE.BoxGeometry(width, height, depth);
    case "cylinder":
      if (shapeCylinderSlice(source) !== undefined) {
        return createSectorGeometry({ width, depth, height, sectorAngle: shapeCylinderSlice(source) });
      }
      return createPrismGeometry(width, height, depth, roundSideCount(source.sides, width, depth), source.segments ?? 1);
    case "ellipse": return createPrismGeometry(width, height, depth, roundSideCount(source.sides, width, depth), source.segments ?? 1);
    case "polygon": return createPrismGeometry(width, height, depth, source.sides ?? 6);
    case "tube":
    case "ring": return createBooleanHollowCylinderGeometry(width, height, depth, source.bevel ?? 4, roundSideCount(source.sides, width, depth));
    case "slot": return createSlotGeometry({ width, depth, height, sides: source.sides });
    case "star": return createStarGeometry({ width, depth, height });
    case "heart": return createHeartGeometry({ width, depth, height });
    case "crescent": return createCrescentGeometry({ width, depth, height });
    case "honeycomb": return createHoneycombGeometry({ width, depth, height });
    case "windowFrame": return createWindowFrameGeometry({ ...source, width, depth, height });
    case "roof": {
      // createBooleanRoofGeometry (editorMeshCore.ts), which it keeps to itself.
      const [w, d] = [width / 2, depth / 2];
      const roof = new THREE.BufferGeometry();
      roof.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-w, 0, -d, w, 0, -d, 0, height, -d, -w, 0, d, w, 0, d, 0, height, d]), 3));
      roof.setIndex([0, 2, 1, 3, 4, 5, 0, 1, 4, 0, 4, 3, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 4]);
      return roof;
    }
    case "dovetail": return createDovetailGeometry({ width, depth, height });
    case "roundedBox": return createRoundedBoxGeometry({ width, depth, height, topBottomFillet: source.topBottomFillet });
    case "knurl": return createKnurlGeometry({ width, height, knurlPattern: source.knurlPattern, knurlCount: source.knurlCount, knurlDepth: source.knurlDepth, knurlChamfer: source.knurlChamfer });
    default: throw new Error(`no mesh for ${source.kind}`);
  }
}

/** geometryMeshForShape's lift onto y = 0, then transformMesh with its taper, twist and lean. */
function worldMesh(source: WorkplaneShape) {
  const geometry = localGeometry(source);
  const prepared = geometry.index ? geometry.toNonIndexed() : geometry;
  prepared.computeBoundingBox();
  const lift = prepared.boundingBox?.min.y ?? 0;
  const position = prepared.getAttribute("position");
  let raw: Vec3[] = [];
  for (let i = 0; i < position.count; i += 1) raw.push([position.getX(i), position.getY(i) - lift, position.getZ(i)]);
  let rawFaces: Array<[number, number, number]> = [];
  for (let i = 0; i + 2 < raw.length; i += 3) rawFaces.push([i, i + 1, i + 2]);
  // A twist turns the mesh cut into bands with short edges, as transformMesh does.
  if (Math.abs(source.extrudeTwist ?? 0) > 1e-6) {
    const ys = raw.map((v) => v[1]);
    const cut = meshForTwist(raw, rawFaces, Math.min(...ys), Math.max(...ys), source.extrudeTwist ?? 0);
    raw = cut.vertices;
    rawFaces = cut.faces;
  }
  const tapered = shapeHasTaper(source);
  const deformed = shapeHasExtrudeDeform(source);
  const minY = Math.min(...raw.map((v) => v[1]));
  const maxY = Math.max(...raw.map((v) => v[1]));
  const span = Math.max(1e-6, maxY - minY);
  // Taper and twist work towards the middle of the mesh's extent (a star is not centred on its origin).
  // A star turns about its own middle instead (#476).
  const cx = deformsAboutOrigin(source) ? 0 : (Math.min(...raw.map((v) => v[0])) + Math.max(...raw.map((v) => v[0]))) / 2;
  const cz = deformsAboutOrigin(source) ? 0 : (Math.min(...raw.map((v) => v[2])) + Math.max(...raw.map((v) => v[2]))) / 2;
  const centerY = source.height / 2;
  const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(source.rotationX ?? 0), THREE.MathUtils.degToRad(meshYawDegrees(source)), THREE.MathUtils.degToRad(source.rotationZ ?? 0), "XYZ"));
  const vertices = raw.map(([x, y, z]) => {
    const t = (y - minY) / span;
    let lx = (x - cx) * (tapered ? shapeTaperScaleAt(source, t, "width") : 1);
    let lz = (z - cz) * (tapered ? shapeTaperScaleAt(source, t, "depth") : 1);
    if (deformed) {
      const d = shapeExtrudeDeformAt(source, t);
      const c = Math.cos(d.twistRadians);
      const s = Math.sin(d.twistRadians);
      [lx, lz] = [lx * c - lz * s + d.offsetX, lx * s + lz * c + d.offsetZ];
    }
    lx += cx;
    lz += cz;
    const v = new THREE.Vector3(lx * mirrorSign(source.mirrorX), (y - centerY) * mirrorSign(source.mirrorY), lz * mirrorSign(source.mirrorZ)).applyMatrix4(matrix);
    return [v.x + source.x, v.y + (source.elevation ?? 0) + centerY, v.z + source.z] as Vec3;
  });
  return { vertices, faces: rawFaces };
}

/** Volume of a section of area `area` scaled linearly from (a0, c0) to (a1, c1) over `height`; a lean shears and keeps it. */
function taperedVolume(area: number, height: number, a0: number, c0: number, a1: number, c1: number) {
  return area * height * (a0 * c0 + (a0 * (c1 - c0) + c0 * (a1 - a0)) / 2 + ((a1 - a0) * (c1 - c0)) / 3);
}

describe("tapered and leaning shapes: exact lofts", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  function body(source: WorkplaneShape, kind: "loft" | "extrusion" = "loft") {
    const profile = cadModifierProfileForShape(source);
    expect(profile?.kind).toBe(kind);
    const mesh = worldMesh(source);
    const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
    const part = { ...(profile as CadModifierProfilePart), expected };
    const local = profileExtrusionSolid(cad, part);
    const t = part.transform;
    const solid = !t ? local : cadTransformRequiresGeneralTransform(t) ? cad.generalTransform(local, t) : cad.transform(local, t);
    expect(cad.isSolid(solid)).toBe(true);
    expect(cad.isValid(solid)).toBe(true);
    return { solid, expected };
  }

  function trueBounds(solid: ShapeHandle) {
    const copy = cad.copy(solid);
    const { positions } = cad.tessellate(copy, { linearDeflection: 0.005, angularDeflection: 0.2 });
    cad.release(copy);
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < positions.length; i += 3) for (let a = 0; a < 3; a += 1) { box[a] = Math.min(box[a], positions[i + a]); box[a + 3] = Math.max(box[a + 3], positions[i + a]); }
    return box;
  }

  const cases: Array<[string, WorkplaneShape, number]> = [
    // [name, shape, area of the undeformed section]
    ["a box tapered to a frustum", shape("box", { width: 30, depth: 20, height: 15, taperTopWidth: 12, taperTopDepth: 8 }), 30 * 20],
    ["a box tapered only in width (a wedge-like prism)", shape("box", { width: 30, depth: 20, height: 15, taperTopWidth: 6, taperTopDepth: 20 }), 30 * 20],
    ["a box leaning", shape("box", { width: 20, depth: 20, height: 25, extrudeTopOffsetX: 8, extrudeTopOffsetZ: -5 }), 20 * 20],
    ["a box tapered, wider on top, and leaning", shape("box", { width: 20, depth: 10, height: 12, taperBottomWidth: 10, taperBottomDepth: 10, taperTopWidth: 24, taperTopDepth: 14, extrudeTopOffsetX: -4 }), 20 * 10],
    ["a cylinder tapered to an oval cone frustum", shape("cylinder", { width: 20, depth: 20, height: 20, taperTopWidth: 8, taperTopDepth: 14 }), Math.PI * 10 * 10],
    // A circle at the bottom, an oval long across at the top: the kernel starts the two rims at different points.
    ["a cylinder tapered to an oval long across", shape("cylinder", { width: 20, depth: 20, height: 20, taperTopWidth: 14, taperTopDepth: 4, extrudeTopOffsetZ: -6 }), Math.PI * 10 * 10],
    // The same, thin and far off to the side: without the split rims this one lofts twisted (0.6 of its volume).
    ["a thin rod flattening into a leaning blade", shape("ellipse", { width: 0.5, depth: 0.5, height: 20, taperTopWidth: 0.5, taperTopDepth: 0.025, extrudeTopOffsetX: -5, extrudeTopOffsetZ: -20 }), Math.PI * 0.25 * 0.25],
    ["a leaning ellipse", shape("ellipse", { width: 30, depth: 16, height: 10, extrudeTopOffsetX: 6 }), Math.PI * 15 * 8],
    ["a tapered hexagon", shape("polygon", { width: 20, depth: 20, height: 10, sides: 6, taperTopWidth: 10, taperTopDepth: 10 }), NaN],
    ["a tapered, leaning tube", shape("tube", { width: 30, depth: 30, height: 20, bevel: 3, taperTopWidth: 18, taperTopDepth: 18, extrudeTopOffsetZ: 4 }), Math.PI * (15 * 15 - 12 * 12)],
    ["a six-sided cylinder tapered", shape("cylinder", { width: 20, depth: 20, height: 10, sides: 6, taperTopWidth: 12, taperTopDepth: 12 }), NaN],
    // Tapered across but not along: the slanted sides twist into ruled surfaces (hyperbolic paraboloids).
    ["a hexagon tapered in width only, leaning", shape("polygon", { width: 20, depth: 20, height: 10, sides: 6, taperTopWidth: 8, taperTopDepth: 20, extrudeTopOffsetZ: 3 }), NaN],
    ["a square tube drawn with 12 sides, tapered in depth only", shape("tube", { width: 30, depth: 30, height: 15, bevel: 4, sides: 12, taperTopWidth: 30, taperTopDepth: 15 }), NaN],
  ];

  // Since #111 the outlines of more shapes loft. Their arcs are drawn as chords,
  // so place and volume agree to the chord's sag rather than exactly; the check
  // the editor itself makes (cadProfileSolidMismatch) holds as for the others.
  const outlineCases: Array<[string, WorkplaneShape]> = [
    // A star is not centred on its origin.
    ["a tapered star", shape("star", { width: 40, depth: 38, height: 12, taperTopWidth: 16, taperTopDepth: 15 })],
    ["a tapered, leaning heart", shape("heart", { width: 30, depth: 26, height: 10, taperTopWidth: 15, taperTopDepth: 13, extrudeTopOffsetZ: 3 })],
    ["a leaning capsule", shape("slot", { width: 40, depth: 16, height: 20, taperTopWidth: 30, taperTopDepth: 12, extrudeTopOffsetX: 6 })],
    ["a tapered crescent", shape("crescent", { width: 30, depth: 30, height: 8, taperTopWidth: 20, taperTopDepth: 20 })],
    ["a tapered honeycomb plate", shape("honeycomb", { width: 50, depth: 40, height: 6, taperTopWidth: 44, taperTopDepth: 34 })],
    // Antigravity round 33: a window frame lofts like the honeycomb plate.
    ["a tapered, leaning window frame", shape("windowFrame", { width: 60, depth: 40, height: 6, taperTopWidth: 54, taperTopDepth: 36, extrudeTopOffsetX: 2 })],
    ["a tapered dovetail", shape("dovetail", { width: 30, depth: 20, height: 10, taperTopWidth: 24, taperTopDepth: 18 })],
    ["a rounded box with round corners only, tapered", shape("roundedBox", { width: 40, depth: 30, height: 20, topBottomFillet: 0, taperTopWidth: 28, taperTopDepth: 20 })],
    // #630: a knurl takes taper, lean and twist; its 45 degree ends narrow with it.
    ["a tapered knurl without chamfer", shape("knurl", { width: 30, depth: 30, height: 20, knurlCount: 24, knurlDepth: 1, knurlChamfer: 0, taperTopWidth: 18, taperTopDepth: 18 })],
    ["a tapered knurl with chamfered ends", shape("knurl", { width: 30, depth: 30, height: 20, knurlCount: 24, knurlDepth: 1, knurlChamfer: 1.5, taperTopWidth: 18, taperTopDepth: 18 })],
    ["a tapered, leaning round knurl with chamfered ends", shape("knurl", { width: 30, depth: 30, height: 20, knurlPattern: "round", knurlCount: 20, knurlDepth: 1, knurlChamfer: 1, taperBottomWidth: 24, taperBottomDepth: 24, taperTopWidth: 36, taperTopDepth: 36, extrudeTopOffsetX: 4, extrudeTopOffsetZ: -3 })],
    ["a twisted knurl with chamfered ends", shape("knurl", { width: 30, depth: 30, height: 20, knurlCount: 16, knurlDepth: 1, knurlChamfer: 1, extrudeTwist: 45 })],
    ["a twisted knurl without chamfer", shape("knurl", { width: 30, depth: 30, height: 20, knurlCount: 16, knurlDepth: 1, knurlChamfer: 0, extrudeTwist: 45 })],
    // Chamfers from a quarter of the height up to the largest the panel allows: the two cones nearly meet in the middle.
    ["a tapered knurl chamfered a quarter of its height", shape("knurl", { height: 10, knurlCount: 24, knurlDepth: 0.6, knurlChamfer: 2.5, taperTopWidth: 16, taperTopDepth: 16 })],
    ["a tapered knurl with the largest chamfer", shape("knurl", { height: 10, knurlCount: 24, knurlDepth: 0.6, knurlChamfer: 4.95, taperTopWidth: 16, taperTopDepth: 16 })],
    ["a leaning knurl with a large chamfer", shape("knurl", { height: 10, knurlCount: 24, knurlDepth: 0.6, knurlChamfer: 3, extrudeTopOffsetX: 3 })],
    ["a tapered, leaning round knurl with a large chamfer", shape("knurl", { height: 10, knurlPattern: "round", knurlCount: 18, knurlDepth: 0.6, knurlChamfer: 4, taperTopWidth: 16, taperTopDepth: 16, extrudeTopOffsetX: 3 })],
  ];

  const outlinePlacement = { x: 12.5, z: -7, elevation: 4, rotation: 33, rotationX: 90, rotationZ: 15, mirrorX: true };
  const outlinePlacements: Array<[string, string, WorkplaneShape]> = outlineCases.flatMap(([name, source]) => [
    [name, "where the display mesh stands", source],
    [name, "turned and mirrored", { ...source, ...outlinePlacement }],
  ]);

  it.each(outlinePlacements)("builds %s %s", (_name, _place, placed) => {
    const { solid, expected } = body(placed);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    trueBounds(solid).forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.15));
    expect(Math.abs(cad.getVolume(solid) / expected.volume - 1)).toBeLessThan(0.015);
  });

  // Antigravity round 33: a gable roof is its triangle pushed along the depth, like the wedge.
  it("builds a gable roof where the display mesh stands, turned and mirrored too", () => {
    const roof = shape("roof", { width: 40, depth: 30, height: 15 });
    for (const placed of [roof, { ...roof, x: 12.5, z: -7, elevation: 4, rotation: 33, rotationX: 90, rotationZ: 15, mirrorX: true }]) {
      const { solid, expected } = body(placed, "extrusion");
      expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
      trueBounds(solid).forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.05));
      expect(cad.getVolume(solid) / expected.volume).toBeCloseTo(1, 6);
    }
  });

  it.each(cases)("builds %s: the display mesh's place and volume, exactly the taper's volume", (_name, source, area) => {
    const { solid, expected } = body(source);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    // Flat sides are drawn exactly; round ones as chords inside the surface.
    trueBounds(solid).forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.05));
    if (Number.isFinite(area)) {
      const taper = shapeTaperDimensions(source);
      const exact = taperedVolume(area, source.height, taper.bottomWidth / source.width, taper.bottomDepth / source.depth, taper.topWidth / source.width, taper.topDepth / source.depth);
      expect(cad.getVolume(solid) / exact).toBeCloseTo(1, 4);
    } else {
      // A polygon is drawn exactly: the display mesh's own volume.
      expect(cad.getVolume(solid) / expected.volume).toBeCloseTo(1, 6);
    }
  });

  // Fine grooves twisted: the smooth loft must not swing out between its sections.
  it.each([[16, 45, 1], [30, 180, 1], [60, 90, 0.6]] as const)("keeps a twisted knurl of %i grooves within its own radius (twist %i)", (count, twist, depth) => {
    const { solid } = body(shape("knurl", { width: 30, depth: 30, height: 20, knurlCount: count, knurlDepth: depth, knurlChamfer: 0, extrudeTwist: twist }));
    trueBounds(solid).forEach((value, index) => expect(Math.abs(value - [-15, 0, -15, 15, 20, 15][index])).toBeLessThan(0.05));
  });

  it("keeps the flat sides of a tapered or leaning box flat: six plane faces", () => {
    for (const [, source] of cases.slice(0, 4)) {
      const { solid } = body(source);
      const faces = cad.getSubShapes(solid, "face");
      expect(faces.length).toBe(6);
      faces.forEach((face) => expect(cad.surfaceType(face)).toBe("plane"));
    }
  });

  it("lofts a polygon whose slanted sides do not stay flat as a whole: one face per side, flat ends", () => {
    const { solid } = body(cases[11][1]);
    const kinds = cad.getSubShapes(solid, "face").map((face) => cad.surfaceType(face));
    expect(kinds.length).toBe(8);
    expect(kinds.filter((kind) => kind === "plane").length).toBeGreaterThanOrEqual(2);
  });

  it("builds a taper that crosses over - wide across at the bottom, deep at the top - facing outwards", () => {
    // The sewn sides of this one come out of the kernel facing inwards; repaired and turned, it is the drawn body.
    const source = shape("polygon", { width: 80, depth: 80, height: 3, sides: 12, taperBottomWidth: 112, taperBottomDepth: 16, taperTopWidth: 4, taperTopDepth: 40, extrudeTopOffsetX: 3, extrudeTopOffsetZ: 7 });
    const { solid, expected } = body(source);
    expect(cad.getVolume(solid)).toBeGreaterThan(0);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    trueBounds(solid).forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.05));
  });

  it.each(cases)("agrees with the display mesh for %s turned, tipped over, mirrored and lifted", (_name, source) => {
    const placement = { x: 12.5, z: -7, elevation: 4, rotation: 33, rotationX: 90, rotationZ: 15, mirrorX: true };
    const { solid, expected } = body({ ...source, ...placement });
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    trueBounds(solid).forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.05));
  });

  it("takes a fillet on every edge of a tapered, leaning box and a chamfer on a tapered cylinder's rims", () => {
    const box = body(cases[3][1]).solid;
    const filleted = cad.fillet(box, cad.getSubShapes(box, "edge"), 1);
    expect(cad.isValid(filleted)).toBe(true);
    expect(cad.getVolume(filleted)).toBeLessThan(cad.getVolume(box));
    const cone = body(cases[4][1]).solid;
    const rims = cad.getSubShapes(cone, "edge").filter((edge) => cad.curveType(edge) !== "line");
    const chamfered = cad.chamfer(cone, rims, 0.5);
    expect(cad.isValid(chamfered)).toBe(true);
  });

  // #184: a twist is a smooth loft through sections 7.5 degrees apart; against the display mesh,
  // now cut into bands and short edges, place and volume agree closely.
  const twistCases: Array<[string, WorkplaneShape]> = [
    ["a twisted square", shape("box", { width: 20, depth: 20, height: 30, extrudeTwist: 90 })],
    ["a twisted flat bar", shape("box", { width: 30, depth: 10, height: 40, extrudeTwist: 180 })],
    ["a twisted, tapered, leaning box", shape("box", { width: 24, depth: 16, height: 30, extrudeTwist: 120, taperTopWidth: 12, taperTopDepth: 10, extrudeTopOffsetX: 5 })],
    ["a twisted star", shape("star", { width: 30, depth: 30, height: 30, extrudeTwist: 90 })],
    ["a twisted hexagon", shape("polygon", { width: 20, depth: 20, height: 25, sides: 6, extrudeTwist: 60 })],
    ["a twisted tube", shape("tube", { width: 30, depth: 30, height: 20, bevel: 3, sides: 8, extrudeTwist: 45 })],
  ];

  const twistPlacement = { x: 12.5, z: -7, elevation: 4, rotation: 33, rotationX: 90, mirrorX: true };
  const twistPlacements: Array<[string, string, WorkplaneShape]> = twistCases.flatMap(([name, source]) => [
    [name, "where the display mesh stands", source],
    [name, "turned and mirrored", { ...source, ...twistPlacement }],
  ]);

  it.each(twistPlacements)("builds %s %s", (_name, _place, placed) => {
    const { solid, expected } = body(placed);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    trueBounds(solid).forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.2));
    expect(Math.abs(cad.getVolume(solid) / expected.volume - 1)).toBeLessThan(0.01);
  });

  const twistedBox = () => body(shape("box", { width: 20, depth: 14, height: 30, extrudeTwist: 90 })).solid;

  it("takes a fillet on every edge of a twisted box", () => {
    const solid = twistedBox();
    const edges = cad.getSubShapes(solid, "edge");
    const filleted = cad.fillet(solid, edges, 1);
    expect(cad.isValid(filleted)).toBe(true);
    expect(cad.getVolume(filleted)).toBeLessThan(cad.getVolume(solid));
  });

  it("takes a chamfer on a twisted box's rims", () => {
    const solid = twistedBox();
    const top = cad.getSubShapes(solid, "face").reduce((best, face) => (cad.getBoundingBox(face).ymin > cad.getBoundingBox(best).ymin ? face : best));
    const rims = cad.getSubShapes(top, "edge");
    const chamfered = cad.chamfer(solid, rims, 1);
    expect(cad.isValid(chamfered)).toBe(true);
  });

  it("takes a shell on a twisted box", () => {
    const solid = twistedBox();
    const shelled = shellSolid(cad, solid, 1.5, "top");
    expect(cad.isValid(shelled)).toBe(true);
    expect(cad.getVolume(shelled)).toBeLessThan(cad.getVolume(solid) * 0.6);
  });

  // A circle or an ellipse has no corner the loft through closed sections could hold on to. Measured on occt-wasm
  // 5.22.1 before these were lofted in quarters: the ellipse 20 x 10 x 30 twisted 30 degrees had 1035 instead of
  // 4712 mm³ (a valid solid, and so it went into a STEP file), twisted 180 degrees the loft failed, and a twisted
  // round tube was never a valid solid.
  const roundTwistCases: Array<[string, WorkplaneShape, number]> = [
    // [name, shape, area of the undeformed section]
    ["an ellipse twisted 30 degrees", shape("ellipse", { width: 20, depth: 10, height: 30, extrudeTwist: 30 }), Math.PI * 10 * 5],
    ["an ellipse twisted 45 degrees", shape("ellipse", { width: 20, depth: 10, height: 30, extrudeTwist: 45 }), Math.PI * 10 * 5],
    ["an ellipse twisted half a turn", shape("ellipse", { width: 20, depth: 10, height: 30, extrudeTwist: 180 }), Math.PI * 10 * 5],
    ["an ellipse twisted the other way", shape("ellipse", { width: 20, depth: 10, height: 30, extrudeTwist: -90 }), Math.PI * 10 * 5],
    ["a round cylinder twisted", shape("cylinder", { width: 20, depth: 20, height: 30, extrudeTwist: 90 }), Math.PI * 10 * 10],
    ["an ellipse twisted, tapered and leaning", shape("ellipse", { width: 20, depth: 10, height: 30, extrudeTwist: 45, taperTopWidth: 12, taperTopDepth: 8, extrudeTopOffsetX: 4 }), Math.PI * 10 * 5],
    ["a cylinder twisted and tapered to an oval long across", shape("cylinder", { width: 20, depth: 20, height: 20, extrudeTwist: 45, taperTopWidth: 14, taperTopDepth: 4, extrudeTopOffsetZ: -6 }), Math.PI * 10 * 10],
    ["a twisted round tube", shape("tube", { width: 30, depth: 30, height: 20, bevel: 3, extrudeTwist: 90 }), Math.PI * (15 * 15 - 12 * 12)],
    ["a twisted oval tube", shape("tube", { width: 20, depth: 10, height: 30, bevel: 2, extrudeTwist: 45 }), Math.PI * (10 * 5 - 8 * 3)],
  ];

  const roundTwistPlacements: Array<[string, string, WorkplaneShape, WorkplaneShape, number]> = roundTwistCases.flatMap(([name, source, area]) => [
    [name, "where the display mesh stands", source, source, area],
    [name, "turned and mirrored", source, { ...source, ...twistPlacement }, area],
  ]);

  it.each(roundTwistPlacements)("builds %s with the volume its slices have, %s", (_name, _place, source, placed, area) => {
    const taper = shapeTaperDimensions(source);
    const exact = taperedVolume(area, source.height, taper.bottomWidth / source.width, taper.bottomDepth / source.depth, taper.topWidth / source.width, taper.topDepth / source.depth);
    const { solid, expected } = body(placed);
    expect(cad.getVolume(solid) / exact).toBeCloseTo(1, 4);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    trueBounds(solid).forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.2));
  });

  it("builds a twisted ellipse as two flat ends and four quarters, read back from a STEP file as the same solid", () => {
    const { solid } = body(roundTwistCases[1][1]);
    const faces = cad.getSubShapes(solid, "face");
    expect(faces).toHaveLength(6);
    expect(faces.filter((face) => cad.surfaceType(face) === "plane")).toHaveLength(2);
    expect(cad.getSubShapes(solid, "edge")).toHaveLength(12);
    const back = cad.importStep(cad.exportStep(solid));
    expect(cad.isValid(back)).toBe(true);
    expect(cad.getVolume(back) / (Math.PI * 10 * 5 * 30)).toBeCloseTo(1, 4);
  });

  const twistedEllipseTopRim = (solid: ShapeHandle) => {
    const top = cad.getSubShapes(solid, "face").reduce((best, face) => (cad.getBoundingBox(face).ymin > cad.getBoundingBox(best).ymin ? face : best));
    const rim = cad.getSubShapes(top, "edge");
    expect(rim).toHaveLength(4);
    return rim;
  };

  it("takes a fillet on a twisted ellipse's rim", () => {
    const { solid } = body(roundTwistCases[1][1]);
    const treated = cad.fillet(solid, twistedEllipseTopRim(solid), 1);
    expect(cad.isValid(treated)).toBe(true);
    expect(cad.getVolume(treated)).toBeLessThan(cad.getVolume(solid));
    expect(cad.getVolume(treated)).toBeGreaterThan(cad.getVolume(solid) * 0.9);
  }, 300_000);

  it("takes a chamfer on a twisted ellipse's rim", () => {
    const { solid } = body(roundTwistCases[1][1]);
    const treated = cad.chamfer(solid, twistedEllipseTopRim(solid), 1);
    expect(cad.isValid(treated)).toBe(true);
    expect(cad.getVolume(treated)).toBeLessThan(cad.getVolume(solid));
    expect(cad.getVolume(treated)).toBeGreaterThan(cad.getVolume(solid) * 0.9);
  }, 300_000);

  it("takes a fillet on a twisted ellipse's seams and rims", () => {
    const { solid } = body(roundTwistCases[1][1]);
    const treated = cad.fillet(solid, cad.getSubShapes(solid, "edge"), 0.5);
    expect(cad.isValid(treated)).toBe(true);
    expect(cad.getVolume(treated)).toBeLessThan(cad.getVolume(solid));
    expect(cad.getVolume(treated)).toBeGreaterThan(cad.getVolume(solid) * 0.9);
  }, 300_000);

  it("takes a shell on a twisted ellipse", () => {
    const { solid } = body(roundTwistCases[1][1]);
    const shelled = shellSolid(cad, solid, 1.5, "top");
    expect(cad.isValid(shelled)).toBe(true);
    expect(cad.getVolume(shelled)).toBeLessThan(cad.getVolume(solid) * 0.7);
  }, 300_000);

  it("leaves a twisted outline with corners or straight sides the one loft it was: the same faces, the outline's volume", () => {
    const kept: Array<[WorkplaneShape, number]> = [
      [shape("roundedBox", { width: 40, depth: 30, height: 20, topBottomFillet: 0, extrudeTwist: 90 }), 2 + 8],
      [shape("slot", { width: 40, depth: 16, height: 20, extrudeTwist: 180 }), 2 + 4],
      [shape("crescent", { width: 30, depth: 30, height: 20, extrudeTwist: 90 }), 2 + 4],
    ];
    for (const [source, faces] of kept) {
      const profile = cadModifierProfileForShape(source) as CadModifierProfilePart;
      const { solid } = body(source);
      expect(cad.getSubShapes(solid, "face")).toHaveLength(faces);
      expect(cad.getVolume(solid) / (profileArea(profile) * source.height)).toBeCloseTo(1, 2);
    }
  });

  it("builds a tapered rounded box with plane sides, so a chamfer along them stays flat (#612)", () => {
    const { solid, expected } = body(shape("roundedBox", { width: 100, depth: 100, height: 20, topBottomFillet: 0, cornerFillet: 5, taperTopWidth: 80, taperTopDepth: 80 }));
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    const faces = cad.getSubShapes(solid, "face");
    expect(faces.filter((face) => cad.surfaceType(face) === "plane")).toHaveLength(2 + 4); // two caps and four sides
    const low = Math.min(...cad.getSubShapes(solid, "vertex").map((vertex) => cad.vertexPosition(vertex).y));
    const bottom = cad.getSubShapes(solid, "edge").filter((edge) => cad.getSubShapes(edge, "vertex").every((vertex) => Math.abs(cad.vertexPosition(vertex).y - low) < 1e-3));
    expect(bottom).toHaveLength(8);
    const chamfered = cad.chamfer(solid, bottom, 2.1);
    expect(cad.isValid(chamfered)).toBe(true);
    // The chamfer along a straight side is one flat strip: the planes the sides stand in give planes again.
    expect(cad.getSubShapes(chamfered, "face").filter((face) => cad.surfaceType(face) === "plane").length).toBeGreaterThanOrEqual(2 + 4 + 4);
  });

  it("builds a tapered cylinder slice at 55 degrees about the circle's middle matching the mesh (#2688)", () => {
    const source = shape("cylinder", { width: 60, depth: 60, height: 20, cylinderAngle: 55, taperTopWidth: 30, taperTopDepth: 30 });
    const { solid, expected } = body(source);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    trueBounds(solid).forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.15));
    // The wedge's apex stays on the circle's middle (0, 0) at both bottom and top.
    const vertices = cad.getSubShapes(solid, "vertex").map((vertex) => cad.vertexPosition(vertex));
    expect(vertices.some((v) => Math.hypot(v.x, v.z) < 1e-4 && Math.abs(v.y) < 1e-4)).toBe(true);
    expect(vertices.some((v) => Math.hypot(v.x, v.z) < 1e-4 && Math.abs(v.y - 20) < 1e-4)).toBe(true);
  });

  it("leaves a tapered sphere on the display mesh", () => {
    expect(cadModifierProfileForShape(shape("sphere", { height: 20, taperTopWidth: 10 }))).toBeNull();
    expect(cadModifierProfileForShape(shape("box", { radius: 2, taperTopWidth: 10 }))).toBeNull();
  });
});
