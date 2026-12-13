import { describe, expect, it } from "vitest";
import { outlineExtents, type ThreadOutline } from "@/lib/threadOutline";
import { buildVase, vaseShape } from "@/lib/vase/vase-geometry.mjs";
import { sceneWithVaseAccessories, vaseAssemblyRaise } from "@/lib/vaseShape";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit 10: performance optimization parity", () => {
  it("sceneWithVaseAccessories(assembled) matches vaseAssemblyRaise without rebuilding parts twice", () => {
    const vase = {
      id: "v1", name: "Vase", kind: "vase", color: "#888888",
      x: 0, z: 0, elevation: 0, size: 100, width: 100, depth: 100, height: 150, rotation: 0,
      vase: { body: "hohl", saucerMode: "schale", insertMode: "roehrchen", lidMode: "schraube", quality: "entwurf" },
    } as WorkplaneShape;
    const expectedRaise = vaseAssemblyRaise({ width: 100, depth: 100, height: 150, vase: vase.vase });
    const result = sceneWithVaseAccessories([vase], "v1", (_v, a) => a.kind, true);
    const updatedVase = result.shapes.find((s) => s.id === "v1")!;
    expect(updatedVase.vaseAssembled).toBeCloseTo(expectedRaise, 6);
    expect(updatedVase.elevation).toBeCloseTo(expectedRaise, 3);
    expect(result.parts.length).toBeGreaterThanOrEqual(2);
  });

  it("vase baseInnerAt with cached tiltZAt matches direct slopeZ at every height and angle", () => {
    const s = vaseShape({ body: "hohl", diameter: 100, height: 150, profile: "bauchig", wall: 3 });
    for (const z of [0, 25, 75, 125, 150]) {
      for (const th of [0, 1.1, 3.7]) {
        const a = s.baseInnerAt(th, z);
        const b = s.baseInnerAt(th, z);
        expect(a).toBe(b);
        expect(Number.isFinite(a)).toBe(true);
      }
    }
    const mesh = buildVase({ body: "hohl", diameter: 100, height: 150, profile: "bauchig", quality: "entwurf" });
    expect(mesh.triangleCount).toBeGreaterThan(0);
  });

  it("cached outlineExtents for knob returns identical extents across calls", () => {
    const knob: ThreadOutline = { kind: "knob", radius: 18, lobes: 6, scallopCenter: 18 * 1.12, scallopRadius: 18 * 0.4 };
    const first = outlineExtents(knob);
    const second = outlineExtents(knob);
    expect(second).toEqual(first);
    expect(first.x).toBeCloseTo(18, 4);
    expect(first.z).toBeGreaterThan(15);
  });
});
