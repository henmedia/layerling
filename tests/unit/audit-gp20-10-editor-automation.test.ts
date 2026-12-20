import { describe, expect, it } from "vitest";
import { booleanAutomationScene } from "@/lib/editorAutomation";

describe("audit gp20-10: editorAutomation", () => {
  it("returns null for Object.prototype property names and unknown case ids", () => {
    for (const badId of ["toString", "constructor", "valueOf", "hasOwnProperty", "__proto__", "", "unknown-case"]) {
      expect(booleanAutomationScene(badId)).toBeNull();
    }
  });

  it("preserves non-square shape dimensions in hole-stl and straight-hole-stl scenes", () => {
    const headRot = booleanAutomationScene("head-rot-hole");
    const headStl = booleanAutomationScene("hole-stl-head");
    const headStraight = booleanAutomationScene("straight-hole-stl-head");
    expect(headRot).not.toBeNull();
    expect(headStl).not.toBeNull();
    expect(headStraight).not.toBeNull();

    expect(headStl!.shapes[0].width).toBe(150);
    expect(headStl!.shapes[0].depth).toBe(190);
    expect(headStl!.shapes[0].height).toBe(230);
    expect(headStraight!.shapes[0].width).toBe(headRot!.shapes[0].width);
    expect(headStraight!.shapes[0].depth).toBe(headRot!.shapes[0].depth);

    const expectedTrapDepth = 20 * Math.cos(Math.PI / 10);
    const trapStl = booleanAutomationScene("hole-stl-trapezohedron");
    const trapStraight = booleanAutomationScene("straight-hole-stl-trapezohedron");
    expect(trapStl!.shapes[0].width).toBe(20);
    expect(trapStl!.shapes[0].depth).toBeCloseTo(expectedTrapDepth, 10);
    expect(trapStraight!.shapes[0].depth).toBeCloseTo(expectedTrapDepth, 10);
  });

  it("keeps explicit text dimension overrides and valid static scenes intact", () => {
    const textStl = booleanAutomationScene("hole-stl-text");
    expect(textStl).not.toBeNull();
    expect(textStl!.shapes[0].width).toBe(42);
    expect(textStl!.shapes[0].depth).toBe(20);
    expect(textStl!.shapes[0].height).toBe(28);

    const cubeHole1 = booleanAutomationScene("cube-hole");
    const cubeHole2 = booleanAutomationScene("cube-hole");
    expect(cubeHole1).not.toBeNull();
    expect(cubeHole1!.label).toBe("solid cube + non-rotated hole cube");
    expect(cubeHole1!.shapes).toHaveLength(2);
    expect(cubeHole1!.shapes[0].width).toBe(28);
    expect(cubeHole1!.shapes[1].hole).toBe(true);
    expect(cubeHole2).toEqual(cubeHole1);

    const normalGroup = booleanAutomationScene("normal-group");
    expect(normalGroup?.shapes).toHaveLength(1);
    const raspi = booleanAutomationScene("raspi-stl-hole");
    expect(raspi?.shapes).toHaveLength(2);
    expect(raspi?.shapes[0].importedMesh?.triangleCount).toBeGreaterThan(0);
  });
});
