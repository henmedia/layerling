import { describe, expect, it, vi } from "vitest";
import { readyForGroupColors } from "@/components/workplane/groupColorsAsPaint";
import * as meshCore from "@/lib/editorMeshCore";
import { groupedShape } from "@/lib/editorBooleans";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The colours of a group that is not cut, and of a bundle, are divided on the page where parts meet, and the kernel that
 * does it is loaded there only when asked for: the split itself runs in a worker with a kernel of its own.
 */
const body = (id: string, color: string, x: number): WorkplaneShape =>
  ({ id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0 });
const pair = () => groupedShape([body("red", "#d41721", -10), body("blue", "#2563eb", 10)])!;

describe("the kernel that divides faces is waited for (gp33-116)", () => {
  const asked = async (shape: WorkplaneShape) => {
    const load = vi.spyOn(meshCore, "getManifoldRuntime").mockRejectedValue(new Error("not here"));
    try {
      await readyForGroupColors([shape]);
      return load.mock.calls.length;
    } finally {
      load.mockRestore();
    }
  };

  it("for a group that is not cut and a bundle showing their parts' colours", async () => {
    expect(await asked(pair())).toBe(1);
    expect(await asked({ ...pair(), groupOperation: "bundle" })).toBe(1);
  });

  it("not for a single body, nor a group in one colour", async () => {
    expect(await asked(body("red", "#d41721", 0))).toBe(0);
    expect(await asked({ ...pair(), multicolor: false })).toBe(0);
  });
});
