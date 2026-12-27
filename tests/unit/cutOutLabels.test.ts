// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { cutOutBodyLabels } from "@/lib/cutOutLabels";
import { setLanguage } from "@/lib/i18n";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

function shape(id: string, name: string, pos: { x?: number; z?: number; elevation?: number; height?: number } = {}): WorkplaneShape {
  return {
    id,
    kind: "cylinder",
    name,
    x: pos.x ?? 0,
    z: pos.z ?? 0,
    elevation: pos.elevation ?? 0,
    rotation: 0,
    width: 20,
    depth: 20,
    height: pos.height ?? 20,
    color: "#cc5533",
    hole: false,
  };
}

afterEach(() => {
  setLanguage("en");
});

describe("cutOutBodyLabels", () => {
  it("leaves unique names unchanged", () => {
    const a = shape("a", "Top log", { x: -35, z: 0 });
    const b = shape("b", "Left log", { x: 0, z: 10 });
    const c = shape("c", "Right log", { x: 35, z: -10 });

    const labels = cutOutBodyLabels([a, b, c], DEFAULT_WORKPLANE_WORKSPACE);
    expect(labels.get("a")).toBe("Top log");
    expect(labels.get("b")).toBe("Left log");
    expect(labels.get("c")).toBe("Right log");
  });

  it("disambiguates duplicate names with X and Y (= -z) only for duplicates", () => {
    const unique = shape("u", "Plate", { x: 0, z: 0 });
    const c1 = shape("c1", "Cylinder", { x: -35, z: 0 });
    const c2 = shape("c2", "Cylinder", { x: 0, z: -20 });
    const c3 = shape("c3", "Cylinder", { x: 35, z: 15 });

    const labels = cutOutBodyLabels([unique, c1, c2, c3], DEFAULT_WORKPLANE_WORKSPACE);
    expect(labels.get("u")).toBe("Plate");
    expect(labels.get("c1")).toBe("Cylinder (X −35, Y 0)");
    expect(labels.get("c2")).toBe("Cylinder (X 0, Y 20)");
    expect(labels.get("c3")).toBe("Cylinder (X 35, Y −15)");
  });

  it("adds Z only when X and Y are equal", () => {
    const low = shape("low", "Cylinder", { x: 0, z: 0, elevation: 0, height: 20 }); // centre Z = 10
    const high = shape("high", "Cylinder", { x: 0, z: 0, elevation: 20, height: 20 }); // centre Z = 30
    const beside = shape("beside", "Cylinder", { x: 40, z: 0, elevation: 0, height: 20 });

    const labels = cutOutBodyLabels([low, high, beside], DEFAULT_WORKPLANE_WORKSPACE);
    expect(labels.get("low")).toBe("Cylinder (X 0, Y 0, Z 10)");
    expect(labels.get("high")).toBe("Cylinder (X 0, Y 0, Z 30)");
    expect(labels.get("beside")).toBe("Cylinder (X 40, Y 0)");
  });

  it("falls back to a running number when X, Y, and Z all match", () => {
    const a = shape("a", "Cylinder", { x: 10, z: -5, elevation: 0, height: 20 });
    const b = shape("b", "Cylinder", { x: 10, z: -5, elevation: 0, height: 20 });

    const labels = cutOutBodyLabels([a, b], DEFAULT_WORKPLANE_WORKSPACE);
    expect(labels.get("a")).toBe("Cylinder (X 10, Y 5, Z 10) #1");
    expect(labels.get("b")).toBe("Cylinder (X 10, Y 5, Z 10) #2");
  });

  it("respects workspace units and locale number format", () => {
    setLanguage("de");
    const a = shape("a", "Zylinder", { x: -12.5, z: 0 });
    const b = shape("b", "Zylinder", { x: 12.5, z: 0 });
    const labelsDe = cutOutBodyLabels([a, b], DEFAULT_WORKPLANE_WORKSPACE);
    expect(labelsDe.get("a")).toBe("Zylinder (X −12,5, Y 0)");
    expect(labelsDe.get("b")).toBe("Zylinder (X 12,5, Y 0)");

    setLanguage("en");
    const imp = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial" as const, scale: "1:1 (inches)" as const, inchFormat: "fraction" as const };
    const i1 = shape("i1", "Cylinder", { x: -38.1, z: 0 });
    const i2 = shape("i2", "Cylinder", { x: 25.4, z: 0 });
    const labelsImp = cutOutBodyLabels([i1, i2], imp);
    expect(labelsImp.get("i1")).toBe("Cylinder (X −1½, Y 0)");
    expect(labelsImp.get("i2")).toBe("Cylinder (X 1, Y 0)");
  });
});
