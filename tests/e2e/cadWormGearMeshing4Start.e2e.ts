import { describe, it } from "vitest";
import { verifyWormGearMeshing, type WormMeshingConfig } from "./helpers/wormGearHarness";

/*
 * 4-start worm and worm wheel meshing across a full revolution (Discussion #2603).
 * Kept in its own file so it runs in parallel with cadWormGear.e2e.ts, cadWormGearMeshing1Start.e2e.ts and cadWormGearMeshingMultiStart.e2e.ts.
 */

describe("worm and worm wheel meshing: 4-start pair (Discussion #2603)", () => {
  it.each<[string, WormMeshingConfig]>([
    ["4-start left throated pair at upper gamma limit (q=10, gamma=21.8 deg)", { starts: 4, q: 10, hand: "left", throated: true, wheelTeeth: 25 }],
  ])("meshes without penetration across a full revolution in 30 deg steps: %s", (_name, cfg) => {
    verifyWormGearMeshing(cfg);
  }, 300000);
});
