import { describe, expect, it } from "vitest";
import {
  changedPortOfScrewHoleGroup,
  portOfScrewHoleGroup,
  portScrewHoleShapes,
  portWithScrewHolesGroup,
} from "@/lib/editorPortScrewHoles";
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

describe("Audit gp32-02: mirrored Toslink screw hole placement and recognition", () => {
  it("places a mirrorY Toslink screw hole below the opening middle instead of above", () => {
    const plain = makePort("toslink", { x: 10, z: -4, elevation: 20 });
    const mirrored = makePort("toslink", { x: 10, z: -4, elevation: 20, mirrorY: true });
    const [plainHole] = portScrewHoleShapes(plain);
    const [mirroredHole] = portScrewHoleShapes(mirrored);
    const middleY = (mirrored.elevation ?? 0) + mirrored.height / 2;
    expect((plainHole.elevation ?? 0) + plainHole.height / 2).toBeCloseTo(middleY + 10, 6);
    expect((mirroredHole.elevation ?? 0) + mirroredHole.height / 2).toBeCloseTo(middleY - 10, 6);
  });

  it("recognizes a Y-mirrored Toslink screw-hole group (plain and rotated) and keeps it mirrored on edit", () => {
    for (const rot of [{ rotation: 0 }, { rotation: 35, rotationX: 20, rotationZ: -15 }]) {
      const group = portWithScrewHolesGroup(makePort("toslink", { x: 10, z: -4, elevation: 20 }))!;
      const mirroredGroup = canonicalizeShape({ ...group, ...rot, mirrorY: true });
      const inside = portOfScrewHoleGroup(mirroredGroup);
      expect(inside, JSON.stringify(rot)).not.toBeNull();
      expect(inside!.mirrorY).toBe(true);

      const edited = changedPortOfScrewHoleGroup(mirroredGroup, { depth: 14 });
      expect(edited, JSON.stringify(rot)).not.toBeNull();
      expect(portOfScrewHoleGroup(edited!)).not.toBeNull();
    }
  });
});
