import { describe, expect, it } from "vitest";
import { shellErrorMessage } from "@/components/workplane/ShellPanel";
import { cadModifierUserErrorMessage } from "@/lib/cadModifierRuntime";
import { t } from "@/lib/i18n";
import { calledOffRefusalLasts, KernelRefusals, kernelGaveUpHollowing } from "@/lib/meshHollow";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { HOLLOW_TIME_UP_MESSAGE, TOO_THICK_MESSAGE } from "@/lib/shellLimits";
import { localizedError } from "@/lib/userErrors";
import type { WorkplaneShape } from "@/types/layerling";

const box = { ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!), hole: false } as WorkplaneShape;
const mesh = () => {
  const [a, b, c, d] = [[0, 0, 0], [30, 0, 0], [0, 0, 30], [0, 30, 0]];
  return splitShapeFromWorldPositions(box, [a, b, c, a, d, b, a, c, d, b, d, c].flat(), "mesh", "Mesh")!;
};

describe("audit gp55-35: Hollow says when time ran out", () => {
  it("words it as too slow, and a wall too thick as before", () => {
    for (const worded of [cadModifierUserErrorMessage, localizedError]) {
      expect(worded(HOLLOW_TIME_UP_MESSAGE)).toBe(t("shell.errorTooSlow"));
      expect(worded(TOO_THICK_MESSAGE)).toBe(t("shell.errorTooThick"));
    }
  });

  it("goes on to the mesh exactly where a wall too thick does", () => {
    const timeUp = new Error(HOLLOW_TIME_UP_MESSAGE);
    expect(kernelGaveUpHollowing(timeUp, true)).toBe(true);
    expect(kernelGaveUpHollowing(timeUp)).toBe(false);
    const shape = mesh(), refusals = new KernelRefusals();
    refusals.add(shape, 3, "top", {}, { message: HOLLOW_TIME_UP_MESSAGE, byLevels: true });
    expect([2, 3, 9].map((wall) => refusals.has(shape, wall, "top"))).toEqual([false, true, true]);
  });

  it("is remembered like a wall too thick, so the same wall does not take its time again", () => {
    expect(calledOffRefusalLasts(box, new Error(HOLLOW_TIME_UP_MESSAGE))).toBe(true);
    expect(calledOffRefusalLasts(box, new Error(TOO_THICK_MESSAGE))).toBe(true);
    expect(calledOffRefusalLasts(mesh(), new Error(HOLLOW_TIME_UP_MESSAGE))).toBe(true);
  });

  it("still names the rounded edges of a box as the likely cause (#401)", () => {
    for (const refusal of [HOLLOW_TIME_UP_MESSAGE, TOO_THICK_MESSAGE]) {
      expect(shellErrorMessage(refusal, true)).toContain(t("shell.errorRoundedEdges"));
      expect(shellErrorMessage(refusal, false)).not.toContain(t("shell.errorRoundedEdges"));
    }
  });
});
