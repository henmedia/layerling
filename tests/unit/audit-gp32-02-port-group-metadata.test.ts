import { describe, expect, it } from "vitest";
import { changedPortOfScrewHoleGroup, portWithScrewHolesGroup } from "@/lib/editorPortScrewHoles";
import { portPresetSize, type PortPreset } from "@/lib/portGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const portAsset = toolbarShapeAssets.find((entry) => entry.kind === "port")!;

function makePort(preset: PortPreset, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const size = portPresetSize(preset, extra.portClearance);
  return canonicalizeShape({
    ...makeShapeFromAsset(portAsset, { x: 0, z: 0, elevation: 0 }, {
      width: size.width,
      depth: 10,
      height: size.height,
      cornerFillet: size.corner,
      portProfile: size.profile,
      portClearance: extra.portClearance,
    }),
    ...extra,
  });
}

describe("Audit gp32-02: plain port grouped with screw holes preserves custom name and formulas", () => {
  it("keeps default preset group names for unnamed or default-named port openings", () => {
    expect(portWithScrewHolesGroup(makePort("toslink"))!.name).toBe("Toslink");
    expect(portWithScrewHolesGroup(makePort("dsub9"))!.name).toBe("D-Sub 9");
    expect(portWithScrewHolesGroup(makePort("toslink", { name: "D-Sub 9" }))!.name).toBe("Toslink");
  });

  it("preserves a custom name and non-setting formulas when grouping a plain port with screw holes", () => {
    const plain = makePort("toslink", {
      name: "Optical out",
      formulas: { x: "10 + 5", elevation: "3", width: "10", length: "12", portClearance: "0.2" },
    });
    const group = portWithScrewHolesGroup(plain)!;
    expect(group.name).toBe("Optical out");
    expect(group.formulas).toEqual({ x: "10 + 5", elevation: "3" });
  });

  it("switches to the new preset name when a group renamed back to its old preset name changes socket", () => {
    const plain = makePort("toslink", { name: "Optical out" });
    const group = { ...portWithScrewHolesGroup(plain)!, name: "Toslink" };
    const dsub = portPresetSize("dsub9");
    const switched = changedPortOfScrewHoleGroup(group, {
      width: dsub.width,
      size: dsub.width,
      height: dsub.height,
      cornerFillet: dsub.corner,
      portProfile: dsub.profile,
    })!;
    expect(switched.name).toBe("D-Sub 9");
  });
});
