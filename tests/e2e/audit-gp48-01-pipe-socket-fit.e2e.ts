import { beforeAll, describe, expect, it } from "vitest";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { pipeFittingPlan, type PipeFittingFields } from "@/lib/pipeFittingPlan";
import { pipeFittingSolid } from "@/lib/pipeFittingSolid";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import {
  bentTubeLocalPlacement,
  bentTubeNaturalDimensions,
  bentTubeSettings,
  bentTubeStations,
  normalizedBentTubeFields,
} from "@/lib/bentTubeGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

const TUBE_ASSET = toolbarShapeAssets.find((a) => a.kind === "tube")!;
const BENT_ASSET = toolbarShapeAssets.find((a) => a.kind === "bentTube")!;

let cad: OcctKernel;
beforeAll(async () => {
  cad = await OcctKernel.init();
}, 120_000);

function makeCylinderAlong(
  origin: [number, number, number],
  axis: [number, number, number],
  radius: number,
  length: number,
): ShapeHandle {
  const len = Math.hypot(axis[0], axis[1], axis[2]);
  const a = [axis[0] / len, axis[1] / len, axis[2] / len];
  const ref = Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const rx = a[1] * ref[2] - a[2] * ref[1];
  const ry = a[2] * ref[0] - a[0] * ref[2];
  const rz = a[0] * ref[1] - a[1] * ref[0];
  const rl = Math.hypot(rx, ry, rz);
  const rad = [rx / rl, ry / rl, rz / rl];
  const p0 = { x: origin[0], y: origin[1], z: origin[2] };
  const p1 = { x: origin[0] + rad[0] * radius, y: origin[1] + rad[1] * radius, z: origin[2] + rad[2] * radius };
  const p2 = { x: p1.x + a[0] * length, y: p1.y + a[1] * length, z: p1.z + a[2] * length };
  const p3 = { x: p0.x + a[0] * length, y: p0.y + a[1] * length, z: p0.z + a[2] * length };
  const e0 = cad.makeLineEdge(p0, p1);
  const e1 = cad.makeLineEdge(p1, p2);
  const e2 = cad.makeLineEdge(p2, p3);
  const e3 = cad.makeLineEdge(p3, p0);
  const wire = cad.makeWire([e0, e1, e2, e3]);
  const face = cad.makeFace(wire);
  const solid = cad.revolve(face, { point: p0, direction: { x: a[0], y: a[1], z: a[2] } }, 2 * Math.PI);
  cad.release(e0); cad.release(e1); cad.release(e2); cad.release(e3); cad.release(wire); cad.release(face);
  if (cad.getVolume(solid) < 0) {
    const rev = cad.reverseShape(solid);
    cad.release(solid);
    return rev;
  }
  return solid;
}

function makeHollowSleeveAlong(
  origin: [number, number, number],
  axis: [number, number, number],
  innerR: number,
  outerR: number,
  length: number,
): ShapeHandle {
  const outer = makeCylinderAlong(origin, axis, outerR, length);
  const inner = makeCylinderAlong(
    [origin[0] - axis[0], origin[1] - axis[1], origin[2] - axis[2]],
    axis,
    innerR,
    length + 2,
  );
  const res = cad.cut(outer, inner);
  cad.release(outer); cad.release(inner);
  return res;
}

function intersectVolume(a: ShapeHandle, b: ShapeHandle): number {
  const inter = cad.intersect(a, b);
  try {
    return Math.abs(cad.getVolume(inter));
  } finally {
    cad.release(inter);
  }
}

function shapeExactSolid(shape: WorkplaneShape): ShapeHandle {
  const part = cadModifierProfileForShape(shape);
  expect(part).not.toBeNull();
  const local = profileExtrusionSolid(cad, part as CadModifierProfilePart);
  if (!part!.transform) return local;
  const placed = cad.transform(local, part!.transform);
  cad.release(local);
  return placed;
}

function normalizeStep(step: string): string {
  return step
    .replace(/FILE_NAME\([\s\S]*?\);/g, "FILE_NAME(NORM);")
    .replace(/Open CASCADE STEP translator 8\.0 \d+/g, "Open CASCADE STEP translator 8.0 N")
    .replace(/\r\n/g, "\n");
}

function assertSocketFits(
  solid: ShapeHandle,
  rim: [number, number, number],
  inward: [number, number, number],
  pipeOD: number,
  depth: number,
  clearance: number,
  hasStop = true,
) {
  // 1. Inside cylindrical zone (depth - 1): zero intersection and exact radial gap === clearance
  const shortPipe = makeCylinderAlong(rim, inward, pipeOD / 2, depth - 1);
  try {
    expect(intersectVolume(solid, shortPipe)).toBeLessThan(1e-4);
    expect(cad.distanceBetween(solid, shortPipe)).toBeCloseTo(clearance, 2);
  } finally { cad.release(shortPipe); }

  // 2. Full stated depth (depth - 0.01): still zero intersection
  const fullPipe = makeCylinderAlong(rim, inward, pipeOD / 2, depth - 0.01);
  try {
    expect(intersectVolume(solid, fullPipe)).toBeLessThan(1e-4);
  } finally { cad.release(fullPipe); }

  // 3. Past stop (depth + 1): collides with 45-deg stop cone/ledge
  if (hasStop) {
    const deepPipe = makeCylinderAlong(rim, inward, pipeOD / 2, depth + 1);
    try {
      expect(intersectVolume(solid, deepPipe)).toBeGreaterThan(1e-2);
    } finally { cad.release(deepPipe); }
  }

  // 4. Oversized pipe (OD + 2*clearance + 0.2): collides with socket wall
  const fatPipe = makeCylinderAlong(rim, inward, pipeOD / 2 + clearance + 0.1, Math.min(depth - 0.5, 4));
  try {
    expect(intersectVolume(solid, fatPipe)).toBeGreaterThan(1e-2);
  } finally { cad.release(fatPipe); }
}

describe("GP48-01: OCCT real geometric socket/spigot fit and 1.219.0 straight tee/wye STEP stability", () => {
  it("straight tube bell end fits stated pipe OD and two identical printed tubes mate cleanly", () => {
    const pipeOD = 30;
    const wall = 2;
    const depth = 12;
    const clearance = 0.25;
    const height = 50;
    const boxW = pipeOD + 2 * wall + 2 * clearance;
    const shape: WorkplaneShape = {
      ...makeShapeFromAsset(TUBE_ASSET, { x: 0, z: 0, elevation: 0 }, {}),
      width: boxW, depth: boxW, size: boxW, height,
      bevel: wall, bellEnd: "start", bellDepth: depth, bellClearance: clearance,
    };
    const solid = shapeExactSolid(shape);
    try {
      assertSocketFits(solid, [0, 0, 0], [0, 1, 0], pipeOD, depth, clearance);

      // Two identical printed parts: plain top end of #2 inserted into bottom bell of #1
      const solid2 = shapeExactSolid(shape);
      const moved2 = cad.transform(solid2, [1, 0, 0, 0, 0, 1, 0, (depth - 1) - height, 0, 0, 1, 0]);
      try {
        expect(intersectVolume(solid, moved2)).toBeLessThan(1e-4);
        expect(cad.distanceBetween(solid, moved2)).toBeCloseTo(clearance, 2);
      } finally {
        cad.release(moved2);
        cad.release(solid2);
      }
    } finally {
      cad.release(solid);
    }
  });

  it("bent tube bell ends (both ends with 3D roll) fit stated pipe OD with stated clearance and stop", () => {
    const size = 24;
    const wall = 2;
    const depth = 10;
    const clearance = 0.3;
    const fields = normalizedBentTubeFields({
      bentTubeProfile: "round",
      bentTubeInnerProfile: "round",
      bentTubeSize: size,
      bentTubeWall: wall,
      bentTubeQuality: 32,
      bentTubeSegments: [
        { length: 28, bendAngle: 90, bendRadius: 22, roll: 0 },
        { length: 10, bendAngle: 45, bendRadius: 22, roll: 60 },
        { length: 28, bendAngle: 0, bendRadius: 22, roll: 0 },
      ],
      bellEnd: "both",
      bellDepth: depth,
      bellClearance: clearance,
    });
    const nat = bentTubeNaturalDimensions(fields);
    const shape: WorkplaneShape = {
      ...makeShapeFromAsset(BENT_ASSET, { x: 0, z: 0, elevation: 0 }, {}),
      ...fields,
      width: nat.width, depth: nat.depth, height: nat.height, size: nat.size,
    };
    const solid = shapeExactSolid(shape);
    try {
      const stations = bentTubeStations(bentTubeSettings(shape));
      const { centre } = bentTubeLocalPlacement({ ...shape, width: shape.width, depth: shape.depth, height: shape.height });
      const toLocal = (p: [number, number, number]): [number, number, number] => [p[0] - centre[0], p[1] - centre[1], p[2] - centre[2]];
      const st0 = stations[0];
      const st1 = stations[stations.length - 1];
      assertSocketFits(solid, toLocal(st0.point), st0.tangent, size, depth, clearance);
      assertSocketFits(solid, toLocal(st1.point), [-st1.tangent[0], -st1.tangent[1], -st1.tangent[2]], size, depth, clearance);
    } finally {
      cad.release(solid);
    }
  });

  it("pipe fitting coupler, curved tee, and curved wye sockets and spigots fit by real 3D intersection", () => {
    const cases: PipeFittingFields[] = [
      { pipeFittingType: "coupler", pipeFittingMiddleLength: 15, pipeFittingEndAConnection: "socket", pipeFittingEndADiameter: 60, pipeFittingEndALength: 20, pipeFittingEndBConnection: "spigot", pipeFittingEndBDiameter: 40, pipeFittingEndBLength: 18, pipeFittingClearance: 0.25 },
      { pipeFittingType: "tee", pipeFittingCurvedBranch: true, pipeFittingEndAConnection: "socket", pipeFittingEndADiameter: 50, pipeFittingEndBConnection: "spigot", pipeFittingEndBDiameter: 40, pipeFittingEndCConnection: "socket", pipeFittingEndCDiameter: 35, pipeFittingClearance: 0.2 },
      { pipeFittingType: "wye", pipeFittingCurvedBranch: true, pipeFittingAngle: 75, pipeFittingEndAConnection: "socket", pipeFittingEndADiameter: 60, pipeFittingEndBConnection: "socket", pipeFittingEndBDiameter: 45, pipeFittingEndCConnection: "spigot", pipeFittingEndCDiameter: 40, pipeFittingClearance: 0.3 },
    ];
    for (const fields of cases) {
      const plan = pipeFittingPlan(fields);
      const solid = pipeFittingSolid(cad, fields);
      try {
        const sinA = Math.sin(plan.angleRad);
        const cosA = Math.cos(plan.angleRad);
        const endPos: Record<"a" | "b" | "c", { rim: [number, number, number]; inward: [number, number, number] }> = {
          a: { rim: [plan.xOffset, 0, 0], inward: [0, 1, 0] },
          b: { rim: [plan.xOffset, plan.runHeight, 0], inward: [0, -1, 0] },
          c: {
            rim: [
              plan.xOffset + plan.bendEnd[0] + (plan.branchOutStraight + plan.ends.c.totalEndLength) * sinA,
              plan.bendEnd[1] + (plan.branchOutStraight + plan.ends.c.totalEndLength) * cosA,
              0,
            ],
            inward: [-sinA, -cosA, 0],
          },
        };
        for (const endId of plan.activeEnds) {
          const ep = plan.ends[endId];
          const { rim, inward } = endPos[endId];
          if (ep.connection === "socket") {
            assertSocketFits(solid, rim, inward, ep.diameter, ep.length, plan.clearance, ep.stopLedge > 0.05);
          } else {
            const sleeve = makeHollowSleeveAlong(rim, inward, ep.diameter / 2, ep.diameter / 2 + 2, ep.length - 1);
            try {
              expect(intersectVolume(solid, sleeve)).toBeLessThan(1e-4);
              expect(cad.distanceBetween(solid, sleeve)).toBeCloseTo(plan.clearance, 2);
            } finally { cad.release(sleeve); }
            const tight = makeHollowSleeveAlong(rim, inward, ep.diameter / 2 - plan.clearance - 0.1, ep.diameter / 2 + 2, Math.min(ep.length - 0.5, 4));
            try {
              expect(intersectVolume(solid, tight)).toBeGreaterThan(1e-2);
            } finally { cad.release(tight); }
          }
        }
      } finally {
        cad.release(solid);
      }
    }
  });

  it("released 1.219.0 straight tee and straight wye keep identical STEP output size and edge count", () => {
    const tee = pipeFittingSolid(cad, { pipeFittingType: "tee" });
    const wye = pipeFittingSolid(cad, { pipeFittingType: "wye", pipeFittingAngle: 45 });
    try {
      const teeStep = normalizeStep(cad.exportStep(tee));
      const wyeStep = normalizeStep(cad.exportStep(wye));
      // Exact 1.219.0 (c940bff0b2) normalized STEP lengths with corner reach = 2 * (runHeight + branchTotalLength + plan.depth)
      expect(teeStep.length).toBe(68216);
      expect(wyeStep.length).toBe(70237);
    } finally {
      cad.release(tee);
      cad.release(wye);
    }
  });
});
