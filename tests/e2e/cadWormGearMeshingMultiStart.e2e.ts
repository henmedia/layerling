import { describe, it } from "vitest";
import { verifyWormGearMeshing, type WormMeshingConfig } from "./helpers/wormGearHarness";

/*
 * Multi-start worm and worm wheel meshing across a full revolution (Discussion #2603).
 * Kept in its own file so it runs in parallel with cadWormGear.e2e.ts and cadWormGearMeshing1Start.e2e.ts.
 */

describe("worm and worm wheel meshing: multi-start pairs (Discussion #2603)", () => {
  it.each<[string, WormMeshingConfig]>([
    ["2-start right throated pair (q=6, gamma=18.4 deg)", { starts: 2, q: 6, hand: "right", throated: true, wheelTeeth: 20 }],
    ["4-start left throated pair at upper gamma limit (q=10, gamma=21.8 deg)", { starts: 4, q: 10, hand: "left", throated: true, wheelTeeth: 25 }],
  ])("meshes without penetration across a full revolution in 30 deg steps: %s", (_name, cfg) => {
    verifyWormGearMeshing(cfg);
  }, 300000);
});
