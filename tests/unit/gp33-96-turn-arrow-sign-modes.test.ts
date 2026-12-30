// @vitest-environment jsdom
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { shapePivotWorld } from "@/lib/rotationPivot";
import type { WorkplaneShape } from "@/types/layerling";
import { bodies, fields, openEditor, setupTurnArrowSignTest, SIDE_FACE, TOWARDS, turnAbout, type, unmountEditor } from "./helpers/turnArrowSignHarness";

/*
 * Turn arrow typed-number checks for turned bodies, custom pivots, groups, multi-selection, plate arrows and side-face workplanes (#182).
 * Split from gp33-96-turn-arrow-sign.test.ts so CI runs them in parallel.
 */
setupTurnArrowSignTest();

describe("a number typed at a turn arrow is what the panel shows (modes)", () => {
  it("a body turned about another axis is turned by the number, the panel's Y going up by it", async () => {
    await openEditor([{ rotation: 30 }]);
    expect(await type("Y", "10")).toBe("0");
    expect(fields()).toEqual([0, 10, 30]);
    expect(await type("Y", "10")).toBe("0");
    expect(fields()).toEqual([0, 20, 30]);
  });

  it("round the body's own pivot", async () => {
    await openEditor([{ rotationPivot: [0.5, -0.5, 0.5] }]);
    const pivot = shapePivotWorld(bodies()[0])!;
    await type("Y", "30");
    expect(fields()).toEqual([0, 30, 0]);
    const after = shapePivotWorld(bodies()[0])!;
    expect(Math.hypot(after.x - pivot.x, after.y - pivot.y, after.z - pivot.z)).toBeLessThan(0.002);
  });

  it("a group", async () => {
    await openEditor([{ kind: "group", groupedShapes: [{ id: "a", kind: "box", name: "A", color: "#ff8800", x: -10, z: 0, elevation: 0, size: 20, width: 20, depth: 30, height: 20, rotation: 0 }, { id: "b", kind: "box", name: "B", color: "#ff8800", x: 10, z: 0, elevation: 0, size: 20, width: 20, depth: 30, height: 10, rotation: 0 }] } as unknown as Partial<WorkplaneShape>]);
    await type("Y", "12");
    expect(fields()).toEqual([0, 12, 0]);
  });

  it("several bodies turn together by the number, right-handed about each axis", async () => {
    for (const at of ["X", "Y", "Z"] as const) {
      await openEditor([{ x: -40 }, { x: 40, rotation: 30 }]);
      const before = bodies();
      expect(await type(at, "25")).toBe("0");
      for (const index of [0, 1]) expect(turnAbout(before[index], bodies()[index], TOWARDS[at]), `${at} ${index}`).toBeCloseTo(25, 1);
      await unmountEditor();
    }
  });

  it("arrows that stay with the plate, on a turned body", async () => {
    for (const at of ["X", "Y", "Z"] as const) {
      await openEditor([{ rotation: 90 }], { workspace: { rotationArrowsOnPlate: true } });
      const before = bodies()[0];
      expect(await type(at, "25")).toBe("0");
      expect(turnAbout(before, bodies()[0], TOWARDS[at]), at).toBeCloseTo(25, 1);
      await unmountEditor();
    }
  });

  it("on a workplane on a side face, about that workplane's own directions", async () => {
    for (const [at, axis] of [["X", new THREE.Vector3(0, 0, -1)], ["Y", new THREE.Vector3(0, 1, 0)], ["Z", new THREE.Vector3(1, 0, 0)]] as const) {
      await openEditor([{}], { workplane: SIDE_FACE });
      const before = bodies()[0];
      expect(await type(at, "25")).toBe("0");
      expect(turnAbout(before, bodies()[0], axis), at).toBeCloseTo(25, 1);
      await unmountEditor();
    }
  });
});
