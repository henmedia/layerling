import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { readMcpDrillJig } from "@/lib/drillJigMcp";
import { readMcpSpots } from "@/lib/spotPatternMcp";
import { runMcpAction } from "./helpers/mcpActionHarness";

/** A cube of 20 mm on the middle of the plate; the command stops with "spot taken" once it has its point and normal. */
const stop = () => {
  throw new Error("spot taken");
};
const scope = {
  THREE,
  LAY_FLAT_SIDES: { top: [0, 1, 0], bottom: [0, -1, 0], left: [-1, 0, 0], right: [1, 0, 0], front: [0, 0, 1], back: [0, 0, -1] },
  mcpTargetShape: () => ({ id: "b1", name: "Box", hidden: false, hole: false, x: 0, z: 0, elevation: 0, height: 20 }),
  bodyLocked: () => false,
  isNonSolidShape: () => false,
  quaternionForShape: () => new THREE.Quaternion(),
  nearestFaceNormal: (_shape: unknown, direction: THREE.Vector3) => direction.clone(),
  meshForShape: () => ({}),
  meshReachAlong: (_mesh: unknown, { y }: THREE.Vector3) => (y > 0.5 ? 20 : y < -0.5 ? 0 : 10),
  readMcpSpots,
  readMcpDrillJig,
  projectInfoRef: { current: { projectId: "p1" } },
  historyJumpRef: { current: 0 },
  geometryAbortRef: { current: null },
  faceReadPositionsOffThread: stop,
  normalizeSupportRib: stop,
  readSupportRibSettings: stop,
  readPrintCheckSettings: () => ({ nozzle: 0.4 }),
  THREAD_INSERT_DEFAULT: "M3",
  CUSTOM_THREAD_INSERT: "custom",
  THREAD_INSERT_SIZES: { some: stop },
  DEFAULT_HOLE_PATTERN: { get form() { return stop(); } },
  normalizeMagnetPocketSpec: stop,
  MAGNET_POCKET_SHAPES: { includes: stop },
};
const run = (action: string, params: Record<string, unknown>, other = {}) =>
  runMcpAction(action, { targetId: "b1", ...params }, { ...scope, ...other }, ["mcpFaceSide", "mcpNormalMeansFace", "mcpCheckLoneSpot", "mcpFaceSpot"]);

describe("audit gp57-34: a point or a normal given alone to a face command", () => {
  const cases = [
    ["perforate_face", 1, 20], ["thread_insert", 1, 20], ["magnet_pocket", 1, 20], ["drilling_jig", 1, 20], ["support_rib", -1, 0],
  ] as const;

  it.each(cases)("%s takes a normal that faces as targetFace does, as in 2.0.0", async (action, up) => {
    await expect(run(action, { normal: [0, 3 * up, 0] })).rejects.toThrow("spot taken");
    await expect(run(action, { normal: [1, 0, 0], targetFace: "right", point: null })).rejects.toThrow("spot taken");
    await expect(run(action, { point: null, normal: action === "support_rib" ? "" : null })).rejects.toThrow("spot taken");
  });

  it.each(cases)("%s refuses a normal that faces another way", async (action) => {
    await expect(run(action, { normal: [1, 0, 0] })).rejects.toThrow(action === "drilling_jig" ? "drilling_jig needs point together with normal" : `${action} needs both point and normal together`);
  });

  it.each(cases)("%s takes a normal that leads to targetFace's own sloped face", async (action) => {
    // The front leans back by 20 degrees: the box's front and the direction given both mean it.
    const lean = new THREE.Vector3(0, Math.sin(Math.PI / 9), Math.cos(Math.PI / 9));
    const nearestFaceNormal = (_shape: unknown, direction: THREE.Vector3) => (direction.z > 0.5 ? lean : direction).clone();
    await expect(run(action, { normal: [0, 0, 1], targetFace: "front" }, { nearestFaceNormal })).rejects.toThrow("spot taken");
    await expect(run(action, { normal: lean.toArray(), targetFace: "front" }, { nearestFaceNormal })).rejects.toThrow("spot taken");
  });

  it.each(cases.filter(([action]) => action !== "drilling_jig"))("%s takes the point targetFace gives, and refuses one off it", async (action, _up, y) => {
    await expect(run(action, { point: [0, y, 0] })).rejects.toThrow("spot taken");
    await expect(run(action, { point: [10, 5, 3] })).rejects.toThrow(`${action} needs both point and normal together`);
  });

  it("tells a spot for one hole from a point that only names the face", async () => {
    // The pattern fills the face from its middle, whichever point of it was given; a single hole would have gone to the middle.
    await expect(run("perforate_face", { point: [5, 20, 3] })).rejects.toThrow("spot taken");
    await expect(run("thread_insert", { point: [5, 20, 3] })).rejects.toThrow("thread_insert needs both point and normal together");
    await expect(run("magnet_pocket", { point: [5, 20, 3] })).rejects.toThrow("magnet_pocket needs both point and normal together");
  });
});
