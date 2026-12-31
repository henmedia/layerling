import { describe, it } from "vitest";
import { verifyWormGearMeshing, type WormMeshingConfig } from "./helpers/wormGearHarness";

/*
 * 1-start worm and worm wheel meshing across a full revolution (Discussion #2603).
 * Kept in its own file so it runs in parallel with cadWormGear.e2e.ts and cadWormGearMeshingMultiStart.e2e.ts.
 */

describe("worm and worm wheel meshing: 1-start pairs (Discussion #2603)", () => {
  it.each<[string, WormMeshingConfig]>([
    ["1-start right throated pair (q=11, gamma=5.2 deg)", { starts: 1, q: 11, hand: "right", throated: true, wheelTeeth: 20 }],
    ["1-start left throated pair (q=11, gamma=5.2 deg)", { starts: 1, q: 11, hand: "left", throated: true, wheelTeeth: 20 }],
  ])("meshes without penetration across a full revolution in 30 deg steps: %s", (_name, cfg) => {
    verifyWormGearMeshing(cfg);
  }, 300000);
});
