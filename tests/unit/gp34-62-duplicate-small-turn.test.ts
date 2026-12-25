import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { turnsAtAll } from "@/lib/geometryRotation";

/*
 * Audit gp34-62: Duplicate again repeats the turn of the copy before. Angles are kept to a hundredth of a degree since
 * Discussion #3012, but a turn under about 0.16 degrees counted as none here, so the next copy stood straight.
 */
const about = (axis: [number, number, number], degrees: number) =>
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...axis).normalize(), THREE.MathUtils.degToRad(degrees));

describe("the turn a repeated duplicate takes over", () => {
  it("sees every turn an angle field can hold, about any axis and in both directions", () => {
    for (const degrees of [0.01, 0.05, 0.1, 0.15, 0.3, 45, 180, 359.95, -0.1]) {
      for (const axis of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 2, 3]] as [number, number, number][]) {
        expect(turnsAtAll(about(axis, degrees)), `${degrees}`).toBe(true);
      }
    }
  });

  it("does not take rounding noise for a turn, nor a full one", () => {
    expect(turnsAtAll(new THREE.Quaternion())).toBe(false);
    expect(turnsAtAll(about([0, 1, 0], 360))).toBe(false);
    const own = about([1, 2, 3], 33.33);
    expect(turnsAtAll(own.clone().multiply(own.clone().invert()))).toBe(false);
    expect(turnsAtAll(about([0, 1, 0], 0.0001))).toBe(false);
  });

  it("is what the editor asks, both for whether the copy was moved and for the copy it lays down", () => {
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    const move = readFileSync("apps/web/src/lib/duplicateMove.ts", "utf8");
    const zero = move.indexOf("function isZeroMoveDelta(");
    expect(zero).toBeGreaterThan(-1);
    expect(move.slice(zero, move.indexOf("\n}", zero))).toContain("!turnsAtAll(delta.rotationDelta)");
    const apply = editor.indexOf("function applyShapeMoveDelta(");
    expect(editor.slice(apply, editor.indexOf("\n}", apply))).toContain("if (!turnsAtAll(delta.rotationDelta))");
  });
});
