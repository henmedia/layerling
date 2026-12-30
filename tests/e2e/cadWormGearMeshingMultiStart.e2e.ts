import { describe, it } from "vitest";
import { verifyWormGearMeshing, type WormMeshingConfig } from "./helpers/wormGearHarness";

/*
 * 2-start worm and worm wheel meshing across a full revolution (Discussion #2603).
 * Kept in its own file so it runs in parallel with cadWormGear.e2e.ts, cadWormGearMeshing1Start.e2e.ts and cadWormGearMeshing4Start.e2e.ts.
 */

describe("worm and worm wheel meshing: 2-start pair (Discussion #2603)", () => {
  it.each<[string, WormMeshingConfig]>([
    ["2-start right throated pair (q=6, gamma=18.4 deg)", { starts: 2, q: 6, hand: "right", throated: true, wheelTeeth: 20 }],
  ])("meshes without penetration across a full revolution in 30 deg steps: %s", (_name, cfg) => {
    verifyWormGearMeshing(cfg);
  }, 300000);
});
