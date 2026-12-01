import { describe, expect, it } from "vitest";
import {
  createThreadGeometry,
  threadBuildPlan,
  threadDriveOutlinePoints,
  threadDriveRadius,
  threadDriveSizeLimits,
  threadNaturalFootprint,
  threadNaturalHeight,
  threadSettings,
  type ThreadShapeFields,
} from "@/lib/threadGeometry";
import { outlineRadius } from "@/lib/threadOutline";
import type { ThreadDrive, ThreadHead } from "@/types/layerling";

/*
 * A drive in a star knob or a wing head (#1131, #1052). Its largest size was worked out from half the head's width,
 * which a knob reaches only on its six lobes and a wing head only along its bar: turned up, a hex socket cut through
 * the scallops and through the side of the bar, and a slot - as long as the head allows by default - came out of a
 * knob's scallops. The size now ends a tenth short of the head's own outline. And the face between drive and outline
 * was zipped by angle, which folds triangles over where a corner of the drive does not see all of the outline between
 * it and the next corner (the far end of a scallop, the bar beyond the hub); there it is filled as an outline with a hole.
 */

const DRIVES: ThreadDrive[] = ["hex", "torx", "phillips", "slot", "robertson"];

function options(fields: ThreadShapeFields) {
  const settings = threadSettings(fields);
  const footprint = threadNaturalFootprint(settings);
  return { ...fields, width: footprint.width, depth: footprint.depth, height: threadNaturalHeight(settings) };
}

/** How near the drive comes to the head's outline at the free face (1: it touches), its edges sampled. */
function reach(fields: ThreadShapeFields) {
  const plan = threadBuildPlan(options(fields));
  const points = threadDriveOutlinePoints(plan.driveOutline!);
  let most = 0;
  for (let index = 0; index + 1 < points.length; index += 1) {
    for (let step = 0; step < 16; step += 1) {
      const x = points[index][0] + ((points[index + 1][0] - points[index][0]) * step) / 16;
      const z = points[index][1] + ((points[index + 1][1] - points[index][1]) * step) / 16;
      most = Math.max(most, Math.hypot(x, z) / outlineRadius(plan.tiers![0].outline, Math.atan2(z, x)));
    }
  }
  return most;
}

/** The mesh: triangles of the free face and the socket's floor that look up into the head, and edges not shared by two triangles running opposite ways. */
function mesh(fields: ThreadShapeFields) {
  const plan = threadBuildPlan(options(fields));
  const position = createThreadGeometry(options(fields)).getAttribute("position").array as Float32Array;
  const floor = Math.fround(plan.socketDepth);
  let turned = 0;
  const ids = new Map<string, number>();
  const corners: number[] = [];
  for (let at = 0; at < position.length; at += 3) {
    const key = `${position[at]},${position[at + 1]},${position[at + 2]}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = ids.size;
      ids.set(key, id);
    }
    corners.push(id);
  }
  const edges = new Map<string, number>();
  for (let at = 0; at < position.length; at += 9) {
    const y = position[at + 1];
    if ((y === 0 || y === floor) && position[at + 4] === y && position[at + 7] === y) {
      const up = (position[at + 5] - position[at + 2]) * (position[at + 6] - position[at]) - (position[at + 3] - position[at]) * (position[at + 8] - position[at + 2]);
      if (up > 0) turned += 1;
    }
    const [a, b, c] = [corners[at / 3], corners[at / 3 + 1], corners[at / 3 + 2]];
    if (a === b || b === c || a === c) continue;
    for (const [from, to] of [[a, b], [b, c], [c, a]]) edges.set(`${from}>${to}`, (edges.get(`${from}>${to}`) ?? 0) + 1);
  }
  let open = 0;
  for (const [key, times] of edges) {
    const [from, to] = key.split(">");
    if (times !== 1 || edges.get(`${to}>${from}`) !== 1) open += 1;
  }
  return { turned, open };
}

describe("a drive in a star knob or a wing head", () => {
  for (const head of ["knob", "wing"] as ThreadHead[]) {
    for (const drive of DRIVES) {
      it.each([3, 5, 8])(`${head} with ${drive}, the head %d times the thread wide: turned up all the way, the drive stays in the head`, (factor) => {
        const fields: ThreadShapeFields = { threadRole: "screw", threadHead: head, threadDiameter: 6, threadHeadDiameter: 6 * factor, threadDrive: drive, threadDriveSize: 1000 };
        const settings = threadSettings(fields);
        expect(settings.driveSize).toBe(threadDriveSizeLimits(settings).max);
        // Sampled finer here than where the limit is worked out.
        expect(reach(fields)).toBeLessThanOrEqual(0.9 + 1e-3);
        expect(reach(fields)).toBeGreaterThan(0.85);
        expect(mesh(fields)).toEqual({ turned: 0, open: 0 });
      });
    }
  }

  it("draws the face round a small drive off the axis's line of sight without folding it", () => {
    // A hex socket of 5 mm in a knob of 18 mm: far inside, but its corners do not see into the far ends of the scallops.
    expect(mesh({ threadRole: "screw", threadHead: "knob", threadDiameter: 6, threadHeadDiameter: 18, threadDrive: "hex" })).toEqual({ turned: 0, open: 0 });
    expect(mesh({ threadRole: "screw", threadHead: "knob", threadDiameter: 6, threadDrive: "slot" })).toEqual({ turned: 0, open: 0 });
    expect(mesh({ threadRole: "screw", threadHead: "wing", threadDiameter: 6, threadDrive: "slot" })).toEqual({ turned: 0, open: 0 });
  });

  it("keeps a wing head's slot along its bar, and a hex socket inside its hub", () => {
    const slot = threadSettings({ threadRole: "screw", threadHead: "wing", threadDiameter: 6, threadDrive: "slot" });
    // The bar is 30 mm long: the slot runs most of it.
    expect(slot.driveSize).toBeGreaterThan(24);
    expect(slot.driveSize).toBeLessThan(26);
    const hex = threadSettings({ threadRole: "screw", threadHead: "wing", threadDiameter: 6, threadDrive: "hex", threadDriveSize: 1000 });
    // Its corners a tenth short of the hub of 6 mm, where the bar does not hold them.
    expect(threadDriveRadius("hex", hex.driveSize)).toBeCloseTo(5.4, 2);
  });

  it("leaves the standard sizes and every other head as they were", () => {
    for (const head of ["knob", "wing"] as ThreadHead[]) {
      expect(threadSettings({ threadRole: "screw", threadHead: head, threadDiameter: 6, threadDrive: "hex" }).driveSize).toBe(5);
      expect(threadSettings({ threadRole: "screw", threadHead: head, threadDiameter: 6, threadDrive: "robertson" }).driveSize).toBe(3.36);
    }
    for (const head of ["cylinder", "hex", "square", "flange"] as ThreadHead[]) {
      for (const drive of DRIVES) {
        const settings = threadSettings({ threadRole: "screw", threadHead: head, threadDiameter: 6, threadDrive: drive, threadDriveSize: 1000 });
        expect(settings.driveSize).toBe(((settings.headDiameter / 2) * 0.9) / threadDriveRadius(drive, 1));
      }
    }
  });
});
