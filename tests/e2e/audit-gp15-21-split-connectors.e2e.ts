import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import {
  buildGroupedShapeFromSelection,
  previewSplitConnectors,
  splitShapeByPlane,
} from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { splitCutFacePieces, type ManifoldSolid } from "@/lib/manifoldSplit";
import { modelSplitPlane } from "@/lib/modelSplit";
import {
  alongTongues,
  cutFaceLongWay,
  foldLineAngle,
  MAX_CONNECTOR_CLEARANCE,
  MAX_CONNECTOR_DEPTH,
  MAX_CONNECTOR_DIAMETER,
  MAX_DOVETAIL_ANGLE,
  MAX_DOVETAIL_DEPTH,
  MAX_DOVETAIL_STOP,
  MAX_DOVETAIL_TURN,
  MAX_DOVETAIL_WIDTH,
  MAX_LIP_WIDTH,
  MAX_TEETH_DEPTH,
  MAX_TEETH_EDGE,
  MIN_CONNECTOR_DEPTH,
  MIN_CONNECTOR_DIAMETER,
  MIN_DOVETAIL_ANGLE,
  MIN_DOVETAIL_DEPTH,
  MIN_DOVETAIL_WIDTH,
  MIN_LIP_WIDTH,
  MIN_TEETH_DEPTH,
  minTeethPitch,
  normalizeSplitConnectorOptions,
  SPLIT_CONNECTOR_DEFAULTS,
  splitPlaneFrame,
  toSplitFrame,
  type SplitConnectorKind,
  type SplitConnectorOptions,
} from "@/lib/splitConnectors";
import {
  MAX_MAGNET_POCKET_DIAMETER,
  MAX_MAGNET_POCKET_HEIGHT,
  MIN_MAGNET_POCKET_DIAMETER,
  MIN_MAGNET_POCKET_HEIGHT,
} from "@/lib/magnetPocket";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<ManifoldToplevel> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

let runtime: ManifoldToplevel;

beforeAll(async () => {
  await setLanguage("en", false);
  kernel.runtime = manifoldModule().then((loaded) => {
    loaded.setup();
    rememberManifoldRuntime(loaded);
    return loaded;
  });
  runtime = await kernel.runtime;
});

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function solidOf(shape: WorkplaneShape, created: { delete?: () => void }[]): ManifoldSolid {
  const mesh = meshForShape(shape);
  const made = new runtime.Mesh({
    numProp: 3,
    vertProperties: new Float32Array(mesh.vertices.flat()),
    triVerts: new Uint32Array(mesh.faces.flat()),
    tolerance: 1e-4,
  });
  made.merge();
  const solid = runtime.Manifold.ofMesh(made);
  created.push(solid);
  return solid;
}

const dispose = (values: { delete?: () => void }[]) =>
  Array.from(new Set(values)).forEach((v) => v.delete?.());

function boxShape(
  id: string,
  width: number,
  depth: number,
  height: number,
  extra: Partial<WorkplaneShape> = {},
): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#d41721",
    x: 0,
    z: 0,
    elevation: 0,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    ...extra,
  } as WorkplaneShape;
}

describe("Audit gp15-21: split teeth overlap check and seeded random connector laws", () => {
  it("reports tooThin and preserves full volume on a tilted thin body where above and below do not overlap", async () => {
    // 40x40x12 box cut at 20° tilt with teethDepth=14 (2*need = 15.2 mm > 12/cos(20°) = 12.77 mm).
    // Previously planSplitTeeth checked above.area() and below.area() separately, placing teeth across
    // the whole face so dropToothSplinters silently deleted large severed chunks.
    const shape = boxShape("thinTilted", 40, 40, 12);
    const mesh = meshForShape(shape);
    const tilted = modelSplitPlane(mesh.vertices, "y", 0, [20, 0])!;
    const projs = mesh.vertices.map(
      (v) => v[0] * tilted.normal[0] + v[1] * tilted.normal[1] + v[2] * tilted.normal[2],
    );
    const pos = (Math.min(...projs) + Math.max(...projs)) / 2;
    const plane = { axis: "y" as const, normal: tilted.normal as [number, number, number], position: pos };

    for (const teethShape of ["triangle", "square"] as const) {
      const opts = normalizeSplitConnectorOptions({
        ...SPLIT_CONNECTOR_DEFAULTS,
        kind: "teeth",
        teethShape,
        teethDepth: 14,
        clearance: 0,
      });
      const preview = await previewSplitConnectors([shape], plane, opts);
      const res = await splitShapeByPlane(shape, plane, opts);
      expect(res.parts).toHaveLength(2);
      expect(preview.tally).toEqual({ placed: 0, faces: 1, tooSmall: 0, tooThin: 1 });
      expect(res.connectors).toEqual(preview.tally);

      const created: { delete?: () => void }[] = [];
      try {
        const body = solidOf(shape, created);
        const halfA = solidOf(res.parts![0], created);
        const halfB = solidOf(res.parts![1], created);
        expect(halfA.status()).toBe("NoError");
        expect(halfB.status()).toBe("NoError");
        expect(halfA.volume() + halfB.volume()).toBeCloseTo(body.volume(), 1);
        const overlap = halfA.intersect(halfB);
        created.push(overlap);
        expect(overlap.volume()).toBeLessThan(0.01);
      } finally {
        dispose(created);
      }
    }
  });

  it("keeps placing teeth on valid thin flat boxes (between need and rimNeed) and thick tilted boxes", async () => {
    // Valid flat box with height=6 mm, split at y=3, teethDepth=4 (posReach=3.0, need=2.6, rimNeed=3.8).
    const flatThin = boxShape("flatThin", 40, 40, 6);
    const flatPlane = { axis: "y" as const, normal: [0, 1, 0] as [number, number, number], position: 3 };
    const flatOpts = normalizeSplitConnectorOptions({
      ...SPLIT_CONNECTOR_DEFAULTS,
      kind: "teeth",
      teethShape: "square",
      teethDepth: 4,
      clearance: 0,
    });
    const flatRes = await splitShapeByPlane(flatThin, flatPlane, flatOpts);
    expect(flatRes.parts).toHaveLength(2);
    expect(flatRes.connectors?.placed).toBeGreaterThan(0);

    // Valid thicker tilted box where both halves share room for teeth.
    const tiltedThick = boxShape("tiltedThick", 40, 40, 24);
    const mesh = meshForShape(tiltedThick);
    const tilted = modelSplitPlane(mesh.vertices, "y", 0, [15, 0])!;
    const projs = mesh.vertices.map(
      (v) => v[0] * tilted.normal[0] + v[1] * tilted.normal[1] + v[2] * tilted.normal[2],
    );
    const pos = (Math.min(...projs) + Math.max(...projs)) / 2;
    const tiltedPlane = { axis: "y" as const, normal: tilted.normal as [number, number, number], position: pos };
    const tiltedOpts = normalizeSplitConnectorOptions({
      ...SPLIT_CONNECTOR_DEFAULTS,
      kind: "teeth",
      teethShape: "triangle",
      teethDepth: 6,
      clearance: 0.2,
    });
    const tiltedRes = await splitShapeByPlane(tiltedThick, tiltedPlane, tiltedOpts);
    expect(tiltedRes.parts).toHaveLength(2);
    expect(tiltedRes.connectors?.placed).toBeGreaterThan(0);

    const created: { delete?: () => void }[] = [];
    try {
      const fBody = solidOf(flatThin, created);
      const fA = solidOf(flatRes.parts![0], created);
      const fB = solidOf(flatRes.parts![1], created);
      expect(fA.volume() + fB.volume()).toBeCloseTo(fBody.volume(), 0);
      const fOverlap = fA.intersect(fB);
      created.push(fOverlap);
      expect(fOverlap.volume()).toBeLessThan(0.01);

      const tA = solidOf(tiltedRes.parts![0], created);
      const tB = solidOf(tiltedRes.parts![1], created);
      expect(tA.status()).toBe("NoError");
      expect(tB.status()).toBe("NoError");
      const tOverlap = tA.intersect(tB);
      created.push(tOverlap);
      expect(tOverlap.volume()).toBeLessThan(0.01);
    } finally {
      dispose(created);
    }
  });

  it("satisfies manifold, volume, fit, protrusion, straight-ends, and determinism laws over 28 seeded random cases", async () => {
    const rng = mulberry32(2026121921);
    const r = (min: number, max: number) => Math.round((min + rng() * (max - min)) * 10) / 10;
    const bodyKinds = ["box", "cylinder", "tube", "roundedBox", "hollowedBox", "rotatedBox", "importedMesh"] as const;

    for (let idx = 0; idx < 28; idx += 1) {
      const bodyKind = bodyKinds[idx % bodyKinds.length];
      const w = r(18, 60);
      const d = r(18, 60);
      const h = r(14, 50);
      const rot = bodyKind === "rotatedBox" ? r(5, 45) : rng() < 0.25 ? r(0, 45) : 0;

      let shape: WorkplaneShape;
      if (bodyKind === "box" || bodyKind === "rotatedBox") {
        shape = boxShape(`b${idx}`, w, d, h, { rotation: rot });
      } else if (bodyKind === "cylinder") {
        shape = boxShape(`c${idx}`, w, w, h, { kind: "cylinder", sides: 32, rotation: rot });
      } else if (bodyKind === "tube") {
        const dia = r(24, 56);
        const wall = r(3, Math.min(8, dia / 2 - 4));
        shape = boxShape(`t${idx}`, dia, dia, h, { kind: "tube", bevel: wall, sides: 32, rotation: rot });
      } else if (bodyKind === "roundedBox") {
        const rad = r(1.5, Math.min(6, Math.min(w, d, h) * 0.25));
        shape = boxShape(`r${idx}`, w, d, h, { radius: rad, steps: 4, rotation: rot });
      } else if (bodyKind === "hollowedBox") {
        const wall = r(3, Math.min(7, Math.min(w, d) / 4));
        const built = await buildGroupedShapeFromSelection([
          boxShape(`ho${idx}`, w, d, h, { rotation: rot }),
          boxShape(`hi${idx}`, Math.max(4, w - 2 * wall), Math.max(4, d - 2 * wall), h + 10, {
            elevation: -5,
            hole: true,
            rotation: rot,
          }),
        ], 400_000);
        shape = built.group!;
      } else {
        const src = boxShape(`im_src${idx}`, w, d, h, { kind: "cylinder", sides: 32, rotation: rot });
        const m = meshForShape(src);
        const positions = m.faces.flatMap((face) => face.flatMap((i) => m.vertices[i]));
        shape = {
          id: `im${idx}`, name: `im${idx}`, kind: "mesh", color: "#0098c7",
          x: 0, z: 0, elevation: 0, size: w, width: w, depth: w, height: h, rotation: 0,
          importedMesh: { positions, baseWidth: w, baseDepth: w, baseHeight: h, triangleCount: positions.length / 9, sourceFormat: "stl" },
        } as unknown as WorkplaneShape;
      }

      const kinds: SplitConnectorKind[] = ["teeth", "teeth", "teeth", "dowels", "plugs", "lip", "dovetail", "magnets"];
      const kind = (bodyKind === "tube" || bodyKind === "hollowedBox") && idx % 2 === 0
        ? "lip"
        : kinds[idx % kinds.length];

      const opts: SplitConnectorOptions = normalizeSplitConnectorOptions({
        ...SPLIT_CONNECTOR_DEFAULTS,
        kind,
        count: rng() < 0.4 ? 0 : 1 + Math.floor(rng() * 6),
        clearance: rng() < 0.25 ? 0 : r(0.05, MAX_CONNECTOR_CLEARANCE),
        diameter: r(MIN_CONNECTOR_DIAMETER, Math.min(12, MAX_CONNECTOR_DIAMETER)),
        depth: r(MIN_CONNECTOR_DEPTH, Math.min(12, MAX_CONNECTOR_DEPTH)),
        dowelBase: rng() < 0.4,
        dowelFilament: rng() < 0.3,
        lipWidth: rng() < 0.5 ? 0 : r(MIN_LIP_WIDTH, Math.min(5, MAX_LIP_WIDTH)),
        dovetailWidth: r(MIN_DOVETAIL_WIDTH, Math.min(12, MAX_DOVETAIL_WIDTH)),
        dovetailDepth: r(MIN_DOVETAIL_DEPTH, Math.min(8, MAX_DOVETAIL_DEPTH)),
        dovetailAngle: rng() < 0.25 ? 0 : r(MIN_DOVETAIL_ANGLE, MAX_DOVETAIL_ANGLE),
        dovetailTurn: r(-MAX_DOVETAIL_TURN, MAX_DOVETAIL_TURN),
        dovetailAutoTurn: rng() < 0.5,
        dovetailChamfers: rng() < 0.6,
        dovetailStop: rng() < 0.5 ? 0 : r(1.5, Math.min(10, MAX_DOVETAIL_STOP)),
        dovetailStopEnd: rng() < 0.5 ? "plus" : "minus",
        magnetDiameter: r(MIN_MAGNET_POCKET_DIAMETER, Math.min(12, MAX_MAGNET_POCKET_DIAMETER)),
        magnetHeight: r(MIN_MAGNET_POCKET_HEIGHT, Math.min(6, MAX_MAGNET_POCKET_HEIGHT)),
        magnetWell: rng() < 0.6,
        teethShape: idx % 2 === 0 ? "triangle" : "square",
        teethDepth: r(MIN_TEETH_DEPTH, Math.min(16, MAX_TEETH_DEPTH)),
        teethTurn: rng() < 0.3 ? 0 : rng() < 0.6 ? 90 : r(-90, 90),
        teethEdge: rng() < 0.4 ? 0 : r(0.5, Math.min(12, MAX_TEETH_EDGE)),
      });

      const mesh = meshForShape(shape);
      const axis = kind === "lip" ? "y" : (["x", "y", "z"] as const)[idx % 3];
      const tilt1 = rng() < 0.4 ? 0 : r(-30, 30);
      const basePlane = modelSplitPlane(mesh.vertices, axis, 0, [tilt1, 0])!;
      const projs = mesh.vertices.map(
        (v) => v[0] * basePlane.normal[0] + v[1] * basePlane.normal[1] + v[2] * basePlane.normal[2],
      );
      const minP = Math.min(...projs);
      const maxP = Math.max(...projs);
      const pos = Math.round((minP + (0.25 + rng() * 0.5) * (maxP - minP)) * 100) / 100;
      const plane = { axis, normal: basePlane.normal as [number, number, number], position: pos };

      const created: { delete?: () => void }[] = [];
      try {
        const preview = await previewSplitConnectors([shape], plane, opts);
        const res1 = await splitShapeByPlane(shape, plane, opts);
        expect(res1.parts?.length).toBeGreaterThanOrEqual(2);
        expect(res1.connectors).toEqual(preview.tally);

        const body = solidOf(shape, created);
        const bodyVol = body.volume();
        const halfA = solidOf(res1.parts![0], created);
        const halfB = solidOf(res1.parts![1], created);
        expect(halfA.status()).toBe("NoError");
        expect(halfB.status()).toBe("NoError");
        expect(halfA.volume()).toBeGreaterThan(0);
        expect(halfB.volume()).toBeGreaterThan(0);
        if (res1.parts![2]) {
          const pins = solidOf(res1.parts![2], created);
          expect(pins.status()).toBe("NoError");
          expect(pins.volume()).toBeGreaterThan(0);
        }

        const sumVol = halfA.volume() + halfB.volume();
        const placed = res1.connectors?.placed ?? 0;
        expect(sumVol).toBeLessThanOrEqual(bodyVol + Math.max(0.2, bodyVol * 1e-4));
        if (placed === 0 || (opts.kind === "teeth" && opts.clearance === 0)) {
          expect(Math.abs(sumVol - bodyVol)).toBeLessThan(Math.max(0.5, bodyVol * 2e-3));
        }

        // Intersection of halves is empty within 0.01 mm³
        const overlap = halfA.intersect(halfB);
        created.push(overlap);
        expect(overlap.volume()).toBeLessThanOrEqual(0.01);

        // No tooth or connector pokes out past the body's outer surface
        const pokeA = halfA.subtract(body);
        const pokeB = halfB.subtract(body);
        created.push(pokeA, pokeB);
        expect(pokeA.volume()).toBeLessThanOrEqual(0.01);
        expect(pokeB.volume()).toBeLessThanOrEqual(0.01);

        // Straight ends promise
        if (opts.kind === "teeth" && placed > 0 && opts.teethEdge > 0 && preview.teeth?.length === 1) {
          const frame = splitPlaneFrame(plane.normal);
          const plain = await splitShapeByPlane(shape, plane);
          if (plain.parts && plain.parts.length >= 2) {
            const pA = solidOf(plain.parts[0], created);
            const pB = solidOf(plain.parts[1], created);
            const pieces = splitCutFacePieces(runtime, pA, pB, frame, plane.position, created);
            if (pieces.length === 1) {
              const angle = foldLineAngle(cutFaceLongWay([pieces[0]]) + opts.teethTurn);
              let rawMin = Infinity;
              let rawMax = -Infinity;
              for (const ring of pieces[0]) {
                for (const pt of ring) {
                  const [s] = alongTongues(angle, pt);
                  if (s < rawMin) rawMin = s;
                  if (s > rawMax) rawMax = s;
                }
              }
              const ribS = preview.teeth[0].front.map((pt) => {
                const u = pt[0] * frame.u[0] + pt[1] * frame.u[1] + pt[2] * frame.u[2];
                const v = pt[0] * frame.v[0] + pt[1] * frame.v[1] + pt[2] * frame.v[2];
                return alongTongues(angle, [u, v])[0];
              });
              const rMin = Math.min(...ribS);
              const rMax = Math.max(...ribS);
              const mp = minTeethPitch(opts.teethDepth, opts.clearance, opts.teethShape);
              if (rawMax - rawMin >= mp + 2 * opts.teethEdge + 0.5) {
                expect(rMin - rawMin).toBeGreaterThanOrEqual(opts.teethEdge - 0.05);
                expect(rawMax - rMax).toBeGreaterThanOrEqual(opts.teethEdge - 0.05);
              }
            }
          }
        }

        // Determinism: same input twice gives identical result
        const res2 = await splitShapeByPlane(shape, plane, opts);
        expect(res2.connectors).toEqual(res1.connectors);
        expect(res2.parts?.[0].importedMesh?.positions).toEqual(res1.parts![0].importedMesh?.positions);
        expect(res2.parts?.[1].importedMesh?.positions).toEqual(res1.parts![1].importedMesh?.positions);
      } finally {
        dispose(created);
      }
    }
  });
});
