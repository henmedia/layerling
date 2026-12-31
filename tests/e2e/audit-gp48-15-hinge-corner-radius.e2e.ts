import { beforeAll, describe, expect, it, vi } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let brep: typeof import("brepjs");
let occtKernel: typeof import("@/lib/brepKernel").occtKernel;
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let importedShapeFromStep: typeof import("@/lib/stepImport").importedShapeFromStep;
let createHingeGeometry: typeof import("@/lib/hingeGeometry").createHingeGeometry;
let hingeBaseOffset: typeof import("@/lib/hingeGeometry").hingeBaseOffset;
let hingePlan: typeof import("@/lib/hingeGeometry").hingePlan;
let meshYawDegrees: typeof import("@/lib/workplaneShapes").meshYawDegrees;
let mirrorSign: typeof import("@/lib/workplaneShapes").mirrorSign;

beforeAll(async () => {
  brep = await import("brepjs");
  ({ occtKernel } = await import("@/lib/brepKernel"));
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ importedShapeFromStep } = await import("@/lib/stepImport"));
  ({ createHingeGeometry, hingeBaseOffset, hingePlan } = await import("@/lib/hingeGeometry"));
  ({ meshYawDegrees, mirrorSign } = await import("@/lib/workplaneShapes"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function hinge(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: `hinge-${Math.random().toString(36).slice(2, 8)}`,
    name: "Hinge",
    kind: "hinge",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    size: 25,
    width: 22.96,
    depth: 24.85,
    height: 6.78,
    rotation: 0,
    hingeCornerRadius: 6.51,
    ...overrides,
  };
}

function worldMeshMetrics(shape: WorkplaneShape) {
  const geom = createHingeGeometry(shape);
  try {
    const pos = geom.getAttribute("position") as THREE.BufferAttribute;
    const idx = geom.getIndex();
    const centerY = shape.height / 2;
    const baseOffset = hingeBaseOffset(hingePlan({ ...shape, depth: shape.depth ?? shape.width }));
    const mat = new THREE.Matrix4()
      .makeTranslation(shape.x, (shape.elevation ?? 0) + centerY, shape.z)
      .multiply(
        new THREE.Matrix4().makeRotationFromEuler(
          new THREE.Euler(
            THREE.MathUtils.degToRad(shape.rotationX ?? 0),
            THREE.MathUtils.degToRad(meshYawDegrees(shape)),
            THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
            "XYZ",
          ),
        ),
      )
      .multiply(new THREE.Matrix4().makeScale(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ)))
      .multiply(new THREE.Matrix4().makeTranslation(0, baseOffset - centerY, 0));
    const triCount = idx ? idx.count / 3 : pos.count / 3;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const min = new THREE.Vector3(Infinity, Infinity, Infinity);
    const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    let signedVol = 0;
    for (let t = 0; t < triCount; t++) {
      const ia = idx ? idx.getX(t * 3) : t * 3;
      const ib = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const ic = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      a.fromBufferAttribute(pos, ia).applyMatrix4(mat);
      b.fromBufferAttribute(pos, ib).applyMatrix4(mat);
      c.fromBufferAttribute(pos, ic).applyMatrix4(mat);
      min.min(a).min(b).min(c);
      max.max(a).max(b).max(c);
      signedVol += (a.x * (b.y * c.z - b.z * c.y) - a.y * (b.x * c.z - b.z * c.x) + a.z * (b.x * c.y - b.y * c.x)) / 6;
    }
    return {
      volume: Math.abs(signedVol),
      bbox: [min.x, min.y, min.z, max.x, max.y, max.z] as const,
    };
  } finally {
    geom.dispose();
  }
}

function stepSolidCount(step: string) {
  return (step.match(/\b(MANIFOLD_SOLID_BREP|BREP_WITH_VOIDS)\s*\(/g) ?? []).length;
}

describe("hinge STEP export with large corner radius (gp48-15)", () => {
  it("keeps both leaves as 2 separate solids matching the display mesh across styles, angles, rotations, and mirrors", async () => {
    const cases: Array<{ label: string; shape: WorkplaneShape; expectedSolids: number }> = [
      { label: "pin flat large corner", shape: hinge(), expectedSolids: 2 },
      { label: "pin folded 75deg", shape: hinge({ hingeAngle: 75 }), expectedSolids: 2 },
      { label: "pin folded -60deg", shape: hinge({ hingeAngle: -60 }), expectedSolids: 2 },
      { label: "pinless raised folded", shape: hinge({ hingeStyle: "pinless", hingeLeafStyle: "raised", hingeAngle: 60, width: 32, depth: 28, height: 8, hingeCornerRadius: 6 }), expectedSolids: 2 },
      { label: "cone fingers (3 independent knuckles)", shape: hinge({ hingeStyle: "cone", hingeLeafStyle: "fingers", width: 42, depth: 24, height: 7, hingeKnuckles: 3, hingeCornerRadius: 5.5 }), expectedSolids: 3 },
      { label: "snap odd rotation + mirrorX", shape: hinge({ hingeStyle: "snap", hingeAngle: 35, rotationX: 17, rotation: 37, rotationZ: -23, mirrorX: true }), expectedSolids: 2 },
      { label: "pin odd rotation + mirrorYZ", shape: hinge({ hingeAngle: 50, rotationX: -21, rotation: 53, rotationZ: 19, mirrorY: true, mirrorZ: true }), expectedSolids: 2 },
      { label: "pin odd rotation + mirrorXYZ", shape: hinge({ hingeAngle: -40, rotationX: 13, rotation: -67, rotationZ: 29, mirrorX: true, mirrorY: true, mirrorZ: true }), expectedSolids: 2 },
    ];

    for (const tc of cases) {
      const exp = await exportShapesToStep([tc.shape]);
      expect(exp.skipped, tc.label).toHaveLength(0);
      expect(exp.exportedCount, tc.label).toBe(1);
      const stepText = await exp.blob.text();
      expect(stepSolidCount(stepText), `${tc.label}: solids`).toBe(tc.expectedSolids);

      // Program's own STEP importer reads it back cleanly.
      const reimportedShape = await importedShapeFromStep(`${tc.label}.step`, await exp.blob.arrayBuffer());
      expect(reimportedShape.importedMesh, tc.label).toBeDefined();

      // Exact world-space comparison against the display mesh.
      const parsed = await brep.importSTEP(exp.blob);
      expect(parsed.ok, tc.label).toBe(true);
      if (!parsed.ok) continue;
      const worldSolid = brep.rotate(parsed.value, -90, { axis: [1, 0, 0] });
      const kernel = occtKernel()!;
      const handle = (worldSolid as unknown as { wrapped: { id: number } }).wrapped.id;
      const tess = kernel.tessellate(handle, { linearDeflection: 0.05, angularDeflection: 0.2 });
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      let signedVol = 0;
      for (let i = 0; i < tess.indices.length; i += 3) {
        const ia = tess.indices[i] * 3;
        const ib = tess.indices[i + 1] * 3;
        const ic = tess.indices[i + 2] * 3;
        const ax = tess.positions[ia], ay = tess.positions[ia + 1], az = tess.positions[ia + 2];
        const bx = tess.positions[ib], by = tess.positions[ib + 1], bz = tess.positions[ib + 2];
        const cx = tess.positions[ic], cy = tess.positions[ic + 1], cz = tess.positions[ic + 2];
        for (const [px, py, pz] of [[ax, ay, az], [bx, by, bz], [cx, cy, cz]]) {
          if (px < min[0]) min[0] = px; if (py < min[1]) min[1] = py; if (pz < min[2]) min[2] = pz;
          if (px > max[0]) max[0] = px; if (py > max[1]) max[1] = py; if (pz > max[2]) max[2] = pz;
        }
        signedVol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
      }

      const disp = worldMeshMetrics(tc.shape);
      const stepVol = Math.abs(signedVol);
      const stepBbox = [min[0], min[1], min[2], max[0], max[1], max[2]] as const;
      const relVol = Math.abs(stepVol - disp.volume) / disp.volume;
      const bboxDiff = Math.max(...disp.bbox.map((v, i) => Math.abs(v - stepBbox[i])));

      expect(relVol, `${tc.label}: relVol`).toBeLessThan(0.01);
      expect(bboxDiff, `${tc.label}: bboxDiff`).toBeLessThan(0.05);
    }
  });
});
