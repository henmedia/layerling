// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from "vitest";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { OcctKernel, type ShapeHandle } from "occt-wasm";

import { freehandStroke, addFreehandStroke, type FreehandSample } from "@/lib/sketchFreehand";
import { applySketchFillet, applySketchChamfer, applySketchCorners, canApplySketchCornerTreatment } from "@/lib/sketchFilletChamfer";
import { sketchProfileWithoutPoint } from "@/lib/sketchPointRemoval";
import { sketchProfileWithArc } from "@/lib/sketchArc";
import { mirrorSketchSelection, sketchMirrorAxisThroughSegment } from "@/lib/sketchMirror";
import { sketchProfileFromSvg } from "@/lib/svgSketch";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import { buildRevolvedSketchSolid } from "@/lib/cadSketchRevolve";
import { buildStrokedSketchSolid, chamferTopEdges } from "@/lib/cadSketchStroke";
import { buildSweptSketchSolid } from "@/lib/cadSketchSweep";
import { buildSketchLoftSolid } from "@/lib/cadSketchLoft";
import { buildInsetSketchSolid } from "@/lib/cadSketchInset";
import { pathWire } from "@/lib/sketchCadWire";
import { sketchCadDeflection, sketchRevolveCadDeflection } from "@/lib/sketchCadDeflection";
import { tessellateCappingFlatGaps } from "@/lib/cadRuledStrips";
import { fromBrepSafe } from "@/lib/cadBrepSafety";
import { meshTreatedBody } from "@/lib/cadMeshAccuracy";
import {
  SKETCH_EDGE_FAILED,
  SKETCH_INSET_UNSUPPORTED,
  SKETCH_STROKE_UNSUPPORTED,
  type SketchCadBuildRequest,
  type SketchCadBuildResponse,
} from "@/lib/sketchCadTypes";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import {
  cadShapeFromSketchProfile,
  cadShapeFromSketchSweep,
  cadShapeFromSketchLoft,
  shapeFromRevolvedSketchProfile,
  sketchBodyAsOperation,
} from "@/lib/editorSketchCad";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import type { SketchInset, SketchPoint, SketchProfile, SketchSegment, SketchStroke, WorkplaneShape } from "@/types/layerling";

const IDENTITY_TRANSFORM = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

let kernel: OcctKernel;
const leakedHandles: number[] = [];

class InProcessSketchCadWorker {
  onmessage: ((event: MessageEvent<SketchCadBuildResponse | Record<string, unknown>>) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onmessageerror: ((event: Event) => void) | null = null;

  constructor() {
    queueMicrotask(() => {
      this.onmessage?.({ data: { type: "kernel-ready" } } as MessageEvent);
    });
  }

  postMessage(request: SketchCadBuildRequest) {
    queueMicrotask(() => {
      let response: SketchCadBuildResponse;
      try {
        kernel.releaseAll();
        if (request.type === "remesh") {
          const solid = fromBrepSafe(kernel, request.brep);
          const meshed = meshTreatedBody(kernel, [solid], solid, request.deflection, request.capped);
          response = {
            type: "built",
            requestId: request.requestId,
            positions: new Float32Array(meshed.mesh.positions),
            normals: new Float32Array(meshed.mesh.normals),
            indices: new Uint32Array(meshed.mesh.indices),
            triangleCount: meshed.mesh.triangleCount,
            brep: request.brep,
            deflection: meshed.deflection,
          };
        } else {
          let result: ShapeHandle;
          if (request.loft) result = buildSketchLoftSolid(kernel, request.loft.sections, request.loft.smooth);
          else if (request.revolve) result = buildRevolvedSketchSolid(kernel, request.profile, request.revolve.startAngle, request.revolve.sweepAngle);
          else if (request.sweep) result = buildSweptSketchSolid(kernel, request.profile);
          else if (request.stroke) {
            const stroked = buildStrokedSketchSolid(kernel, request.profile, request.stroke, request.height);
            if (!stroked) throw new Error(SKETCH_STROKE_UNSUPPORTED);
            result = stroked;
          } else if (request.inset) {
            const inset = buildInsetSketchSolid(kernel, request.profile, request.inset, request.height);
            if (!inset) throw new Error(SKETCH_INSET_UNSUPPORTED);
            result = inset;
          } else {
            const regions = cadSketchRegions(request.profile);
            if (regions.length === 0) throw new Error("No closed profile found");
            const solids = regions.map((region) => {
              let face = kernel.makeFace(pathWire(kernel, region.outer));
              if (region.holes.length > 0) face = kernel.addHolesInFace(face, region.holes.map((hole) => pathWire(kernel, hole)));
              return kernel.extrude(face, 0, request.height, 0);
            });
            result = solids.length === 1 ? solids[0] : kernel.makeCompound(solids);
            if (!kernel.isValid(result)) throw new Error("OpenCascade produced invalid sketch topology");
          }
          if (request.topChamfer && !request.revolve && !request.sweep && !request.loft) {
            const chamfered = chamferTopEdges(kernel, result, request.height, request.topChamfer);
            if (!chamfered) throw new Error(SKETCH_EDGE_FAILED);
            result = chamfered;
          }
          const deflection = request.revolve ? sketchRevolveCadDeflection(request.profile, request.revolve.smoothness) : sketchCadDeflection(request.profile);
          const brep = kernel.toBREP(result);
          const mesh = tessellateCappingFlatGaps(kernel, result, { linearDeflection: deflection.linear, angularDeflection: deflection.angular });
          response = {
            type: "built",
            requestId: request.requestId,
            positions: new Float32Array(mesh.positions),
            normals: new Float32Array(mesh.normals),
            indices: new Uint32Array(mesh.indices),
            triangleCount: mesh.triangleCount,
            brep,
            deflection,
          };
        }
      } catch (err) {
        response = { type: "error", requestId: request.requestId, message: err instanceof Error ? err.message : String(err) };
      } finally {
        kernel.releaseAll();
        if (kernel.shapeCount !== 0) leakedHandles.push(kernel.shapeCount);
      }
      this.onmessage?.({ data: response } as MessageEvent);
    });
  }

  terminate() {}
}

(globalThis as unknown as { Worker: unknown }).Worker = InProcessSketchCadWorker;

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeIdGen(tag: string) {
  let n = 0;
  return (p: string) => `${tag}_${p}_${++n}`;
}

function trueSignedVolume(positions: Float32Array) {
  let vol = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const ax = positions[i], ay = positions[i + 1], az = positions[i + 2];
    const bx = positions[i + 3], by = positions[i + 4], bz = positions[i + 5];
    const cx = positions[i + 6], cy = positions[i + 7], cz = positions[i + 8];
    vol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return Math.abs(vol);
}

function makePolygon(rng: () => number, genId: (p: string) => string, n: number, cx = 0, cz = 0, rMin = 10, rMax = 20): SketchProfile {
  const pts: SketchPoint[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (rng() - 0.5) * (Math.PI / n) * 0.3;
    const r = rMin + rng() * (rMax - rMin);
    pts.push({ id: genId("p"), x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, mode: "corner" });
  }
  const segs: SketchSegment[] = pts.map((p, i) => ({
    id: genId("s"),
    kind: "line",
    startId: p.id,
    endId: pts[(i + 1) % pts.length].id,
  }));
  return { points: pts, segments: segs };
}

function assertShapeLaws(shape: WorkplaneShape, checkStep = false) {
  expect(Number.isFinite(shape.width) && shape.width > 0).toBe(true);
  expect(Number.isFinite(shape.depth) && shape.depth > 0).toBe(true);
  expect(Number.isFinite(shape.height) && shape.height > 0).toBe(true);
  const pos = shape.importedMesh?.positions;
  expect(pos && pos.length >= 9).toBe(true);
  for (let i = 0; i < pos!.length; i++) expect(Number.isFinite(pos![i])).toBe(true);

  const soup = analyzeTriangleSoup(pos!);
  const meshVol = trueSignedVolume(pos!);
  expect(meshVol).toBeGreaterThan(1e-3);
  expect(soup.boundaryEdges).toBe(0);
  expect(soup.nonManifoldEdges).toBe(0);

  if (shape.cadBrep) {
    try {
      kernel.releaseAll();
      const solid = kernel.fromBREP(shape.cadBrep);
      expect(kernel.isValid(solid)).toBe(true);
      const exactVol = kernel.getVolume(solid);
      expect(exactVol).toBeGreaterThan(1e-3);
      expect(Math.abs(exactVol - meshVol) / Math.max(exactVol, 1)).toBeLessThan(0.05);
      const box = kernel.getBoundingBox(solid, true);
      expect(Math.abs((box.xmax - box.xmin) - shape.width)).toBeLessThan(0.5);
      expect(Math.abs((box.ymax - box.ymin) - shape.height)).toBeLessThan(0.5);
      expect(Math.abs((box.zmax - box.zmin) - shape.depth)).toBeLessThan(0.5);

      if (checkStep) {
        const hasOffset =
          kernel.getSubShapes(solid, "edge").some((e) => kernel.curveType(e) === "offset") ||
          kernel.getSubShapes(solid, "face").some((f) => kernel.surfaceType(f) === "offset");
        const exportable = hasOffset ? kernel.generalTransform(solid, IDENTITY_TRANSFORM) : solid;
        const step = kernel.exportStep(exportable);
        expect(step).toContain("ISO-10303-21;");
        expect(step).toContain("END-ISO-10303-21;");
        const imported = kernel.importStep(step);
        const stepVol = kernel.getVolume(imported);
        expect(Math.abs(stepVol - exactVol) / Math.max(exactVol, 1)).toBeLessThan(0.02);
      }
    } finally {
      kernel.releaseAll();
    }
  }
}

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(resolve("apps/web/public") + "/").href);
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  kernel = await OcctKernel.init({ wasm });
});

describe("Audit gp17-01: Seeded sketch pipeline (2D edits -> 3D CAD -> STEP -> re-edit)", () => {
  it("builds valid manifold + STEP bodies across freehand, fillet/chamfer, point removal, arc, mirror, stroke, inset, and re-edit", async () => {
    const rng = makeRng(170101);
    const genId = makeIdGen("ext");

    // 1. Polygon -> multi-corner fillet -> point removal -> extrude -> re-edit
    let poly = makePolygon(rng, genId, 6, 0, 0, 14, 24);
    const corners = poly.points.filter((p) => canApplySketchCornerTreatment(poly, p.id)).map((p) => p.id);
    poly = applySketchCorners(poly, corners.slice(0, 2), "fillet", 2, genId)?.profile ?? poly;
    const base = await cadShapeFromSketchProfile(poly, 10);
    assertShapeLaws(base, true);

    const edited = sketchProfileWithoutPoint(poly, poly.points[0].id);
    const rebuilt = await cadShapeFromSketchProfile(edited, 10, base);
    const fresh = await cadShapeFromSketchProfile(edited, 10);
    assertShapeLaws(rebuilt, false);
    expect(Math.abs(trueSignedVolume(rebuilt.importedMesh!.positions) - trueSignedVolume(fresh.importedMesh!.positions))).toBeLessThan(1.0);
    expect(rebuilt.width).toBeCloseTo(fresh.width, 2);
    expect(rebuilt.depth).toBeCloseTo(fresh.depth, 2);

    // 2. Closed freehand loop + stroke -> extrude + STEP
    const samples: FreehandSample[] = Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2;
      const rr = 16 * (1 + 0.2 * Math.sin(3 * a));
      return { x: Math.cos(a) * rr, z: Math.sin(a) * rr };
    });
    samples.push({ ...samples[0] });
    const fh = freehandStroke(samples, { tolerance: 0.6, closeReach: 4 }, genId)!;
    const fhProfile = addFreehandStroke({ points: [], segments: [] }, fh, 2).profile;
    const stroke: SketchStroke = { width: 2, align: "center", join: "round", cap: "flat" };
    const strokedShape = await cadShapeFromSketchProfile({ ...fhProfile, stroke }, 8);
    assertShapeLaws(strokedShape, true);

    // 3. Inset with distance + corner radius (polygon and freehand spline) -> extrude + STEP
    const inset: SketchInset = { distance: 1.5, radius: 1.5 };
    const insetShape = await cadShapeFromSketchProfile({ ...makePolygon(rng, genId, 4, 0, 0, 16, 20), inset }, 8);
    assertShapeLaws(insetShape, true);
    const fhInsetShape = await cadShapeFromSketchProfile({ ...fhProfile, inset: { distance: 1, radius: 1 } }, 8);
    assertShapeLaws(fhInsetShape, true);

    // 4. Arc + Mirror -> extrude + STEP
    const p0: SketchPoint = { id: genId("p"), x: 0, z: -12, mode: "corner" };
    const p1: SketchPoint = { id: genId("p"), x: 0, z: 12, mode: "corner" };
    const p2: SketchPoint = { id: genId("p"), x: -12, z: 6, mode: "corner" };
    const axisSegId = genId("s");
    const half: SketchProfile = {
      points: [p0, p1, p2],
      segments: [
        { id: axisSegId, kind: "line", startId: p0.id, endId: p1.id, construction: true },
        { id: genId("s"), kind: "line", startId: p1.id, endId: p2.id },
      ],
    };
    const arced = sketchProfileWithArc(half, { x: p2.x, z: p2.z, pointId: p2.id }, { x: -10, z: -4 }, { x: p0.x, z: p0.z, pointId: p0.id })!.profile;
    const axis = sketchMirrorAxisThroughSegment(arced, axisSegId)!;
    const solidSegs = arced.segments.filter((s) => !s.construction).map((s) => s.id);
    const mirrored = mirrorSketchSelection(arced, { kind: "multiple", pointIds: arced.points.map((p) => p.id), segmentIds: solidSegs }, axis, genId)!.profile;
    const mirShape = await cadShapeFromSketchProfile(mirrored, 8);
    assertShapeLaws(mirShape, true);

    // 5. SVG -> Sketch -> 3D -> Re-edit
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="60mm" height="60mm" viewBox="0 0 60 60"><path fill="#000" fill-rule="evenodd" d="M 5 5 L 55 5 L 55 55 L 5 55 Z M 30 20 A 10 10 0 1 0 30 40 A 10 10 0 1 0 30 20 Z"/></svg>`;
    const svgProf = sketchProfileFromSvg(svg)!;
    const svgShape = await cadShapeFromSketchProfile(svgProf, 6);
    assertShapeLaws(svgShape, true);
  });

  it("builds valid loft, sweep, and revolve bodies with holes, re-edit, operation switch, and 0 leaked handles", async () => {
    const rng = makeRng(170102);
    const genId = makeIdGen("lsr");

    // 1. Loft with holes
    const bo = makePolygon(rng, genId, 5, 0, 0, 18, 22);
    const bi = makePolygon(rng, genId, 4, 0, 0, 5, 7);
    const bot: SketchProfile = { points: [...bo.points, ...bi.points], segments: [...bo.segments, ...bi.segments] };
    const to = makePolygon(rng, genId, 5, 0, 0, 12, 16);
    const ti = makePolygon(rng, genId, 4, 0, 0, 4, 5);
    const top: SketchProfile = { points: [...to.points, ...ti.points], segments: [...to.segments, ...ti.segments] };
    const loftShape = await cadShapeFromSketchLoft([
      { profile: bot, filled: bot, place: { centerX: 0, centerZ: 0, x: 0, z: 0, y: 0, rotation: 0 } },
      { profile: top, filled: top, place: { centerX: 0, centerZ: 0, x: 4, z: -3, y: 18, rotation: 25 } },
    ]);
    assertShapeLaws(loftShape, true);

    // 2. Sweep with hole along closed path + re-edit
    const swOuter = makePolygon(rng, genId, 4, 0, 0, 4, 5);
    const swHole = makePolygon(rng, genId, 4, 0, 0, 1.5, 2);
    const p0: SketchPoint = { id: genId("cp"), x: 20, z: 0, mode: "corner" };
    const p1: SketchPoint = { id: genId("cp"), x: 50, z: 12, mode: "corner" };
    const swProf: SketchProfile = {
      points: [...swOuter.points, ...swHole.points, p0, p1],
      segments: [
        ...swOuter.segments,
        ...swHole.segments,
        { id: genId("cs"), kind: "line", startId: p0.id, endId: p1.id, construction: true },
      ],
    };
    const swShape = await cadShapeFromSketchSweep(swProf);
    assertShapeLaws(swShape, true);
    const swEdited: SketchProfile = { ...swProf, points: swProf.points.map((pt) => (pt.id === p1.id ? { ...pt, x: pt.x + 6 } : pt)) };
    const swRebuilt = await cadShapeFromSketchSweep(swEdited, swShape);
    const swFresh = await cadShapeFromSketchSweep(swEdited);
    expect(Math.abs(trueSignedVolume(swRebuilt.importedMesh!.positions) - trueSignedVolume(swFresh.importedMesh!.positions))).toBeLessThan(1.0);

    // 3. Revolve with hole + partial revolve + switch operation to extrude
    const ro = makePolygon(rng, genId, 5, -24, 0, 10, 12);
    const rh = makePolygon(rng, genId, 4, -24, 0, 3, 4);
    const revProf: SketchProfile = { points: [...ro.points, ...rh.points], segments: [...ro.segments, ...rh.segments] };
    const revShape = await shapeFromRevolvedSketchProfile(revProf, { sweepAngle: 360, startAngle: 0 });
    assertShapeLaws(revShape, true);

    const switched = await sketchBodyAsOperation(revShape, revShape.sketchProfile!, "extrude");
    expect(switched).not.toBeNull();
    assertShapeLaws(switched!, false);

    expect(leakedHandles).toEqual([]);
  });

  it("keeps exact stroke/inset solids when an offset micro-edge tessellates soundly, and falls back only when it cracks", async () => {
    // Seeded freehand spline whose round offset emits a < 1e-4 mm wire edge:
    // at w=1.2 (stroke) and d=2, r=1.5 (inset) it tessellates soundly and must keep its exact body;
    // at w=0.4 (stroke) the sliver cracks the mesh and must fall back.
    const rng = makeRng(20261219);
    const genId = makeIdGen("micro");
    const n = 24 + Math.floor(rng() * 18);
    const freq1 = 2 + Math.floor(rng() * 4);
    const freq2 = 3 + Math.floor(rng() * 5);
    const amp1 = 0.08 + rng() * 0.22;
    const amp2 = 0.04 + rng() * 0.12;
    const phase = rng() * Math.PI * 2;
    const rBase = 16 + rng() * 12;
    const samples: FreehandSample[] = Array.from({ length: n }, (_, k) => {
      const a = (k / n) * Math.PI * 2;
      const r = rBase * (1 + amp1 * Math.sin(freq1 * a + phase) + amp2 * Math.cos(freq2 * a));
      return { x: Math.cos(a) * r, z: Math.sin(a) * r };
    });
    samples.push({ ...samples[0] });
    const fh = freehandStroke(samples, { tolerance: 0.4 + rng() * 0.6, closeReach: 4 }, genId)!;
    const profile = addFreehandStroke({ points: [], segments: [] }, fh, 2).profile;

    const soundStrokeSpec: SketchStroke = { width: 1.2, align: "center", join: "round", cap: "flat" };
    const soundInsetSpec: SketchInset = { distance: 2, radius: 1.5 };
    const crackedStrokeSpec: SketchStroke = { width: 0.4, align: "center", join: "round", cap: "flat" };

    kernel.releaseAll();
    expect(buildStrokedSketchSolid(kernel, profile, soundStrokeSpec, 6)).not.toBeNull();
    kernel.releaseAll();
    expect(buildInsetSketchSolid(kernel, profile, soundInsetSpec, 6)).not.toBeNull();
    kernel.releaseAll();
    expect(buildStrokedSketchSolid(kernel, profile, crackedStrokeSpec, 6)).toBeNull();
    kernel.releaseAll();

    const soundStroke = await cadShapeFromSketchProfile({ ...profile, stroke: soundStrokeSpec }, 6);
    assertShapeLaws(soundStroke, false);

    const soundInset = await cadShapeFromSketchProfile({ ...profile, inset: soundInsetSpec }, 6);
    assertShapeLaws(soundInset, false);

    const crackedStroke = await cadShapeFromSketchProfile({ ...profile, stroke: crackedStrokeSpec }, 6);
    assertShapeLaws(crackedStroke, false);

    expect(leakedHandles).toEqual([]);
  });
});
