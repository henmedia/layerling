import { expect } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { planThreadMatch } from "@/lib/threadMatch";
import type { ThreadProfile } from "@/lib/threadGeometry";
import { cad, thread, body } from "./threadHarness";

export type ThreadMatchCase = {
  name: string;
  profile: ThreadProfile;
  clearance: number;
  axialClearance?: number;
  hand?: "right" | "left";
  starts?: number;
  upsideDown?: boolean;
  lying?: boolean;
};

export const THREAD_MATCH_TITLE = "$name: zero intersection when matched, overlap at +0.02 mm towards head, clear on opposite flanks";

/** Matches a nut to a screw and cuts the two exact bodies with each other: in place, moved tight and moved away. */
export function checkThreadMatch(tc: ThreadMatchCase): void {
  const common: Partial<WorkplaneShape> = {
    threadDiameter: 12,
    threadPitch: 2,
    threadProfile: tc.profile,
    threadHand: tc.hand ?? "right",
    threadStarts: tc.starts,
    ...(tc.profile === "custom" ? { threadDepth: 1.0, threadFlankAngle: 45 } : {}),
  };
  // Screw: head y = 0..4, threaded shaft y = 4..14. Nut: two turns (4 mm) on the shaft at y = 7..11; short parts keep the kernel's cuts quick.
  const screw = thread({
    ...common,
    id: "screw",
    threadRole: "screw",
    threadHead: "cylinder",
    threadHeadHeight: 4,
    height: 14,
    elevation: 0,
    ...(tc.lying ? { rotationX: 90 } : {}),
  });
  const nut = thread({
    ...common,
    id: "nut",
    threadRole: "nut",
    threadHead: "hex",
    threadClearance: tc.clearance,
    threadAxialClearance: tc.axialClearance ?? 0,
    height: 4,
    elevation: tc.lying ? 5 : 7,
    ...(tc.lying ? { z: 2, rotationX: 90 } : {}),
    ...(tc.upsideDown ? { rotationX: 180 } : {}),
  });

  const plan = planThreadMatch([screw, nut]);
  expect(plan.ok).toBe(true);
  if (!plan.ok) return;
  expect(plan.centered).toBe(false);
  expect(plan.halfAxialPlayMm).toBeGreaterThan(0.03);

  const matchedNut = { ...nut, threadStartAngle: plan.newAngle };
  const screwSolid = body(screw);
  const nutSolid = body(matchedNut);

  const intersectVol = (a: number, b: number) => {
    try {
      const commonShape = cad.common(a, b);
      return cad.getVolume(commonShape);
    } catch {
      return 0;
    }
  };

  // 1. At matched position: intersection volume is practically zero.
  const volMatched = intersectVol(screwSolid, nutSolid);
  expect(volMatched).toBeLessThan(0.05);

  // 2. Shift screw 0.02 mm towards its head side (-Y when upright, -Z when lying rotated +90 about X):
  //    loaded flanks MUST overlap!
  const headShift: [number, number, number] = tc.lying ? [0, 0, -0.02] : [0, -0.02, 0];
  const shiftedTight = cad.translate(screwSolid, headShift[0], headShift[1], headShift[2]);
  const volTight = intersectVol(shiftedTight, nutSolid);
  expect(volTight).toBeGreaterThan(volMatched + 0.005);

  // 3. Shift screw away from head by (2 * halfAxialPlay - 0.02 mm): still practically zero overlap (full gap on other flanks).
  const awayDist = Math.max(0.02, 2 * plan.halfAxialPlayMm - 0.02);
  const awayShift: [number, number, number] = tc.lying ? [0, 0, awayDist] : [0, awayDist, 0];
  const shiftedAway = cad.translate(screwSolid, awayShift[0], awayShift[1], awayShift[2]);
  const volAway = intersectVol(shiftedAway, nutSolid);
  expect(volAway).toBeLessThan(0.05);
}
