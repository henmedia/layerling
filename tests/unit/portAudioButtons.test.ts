import { describe, expect, it } from "vitest";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { changedPortOfScrewHoleGroup, portOfScrewHoleGroup, portScrewHoleShapes, portWithScrewHolesGroup, screwHolesOfPort } from "@/lib/editorPortScrewHoles";
import { groupedShape } from "@/lib/editorBooleans";
import { PORT_PRESET_ORDER, PORT_PRESETS, maxPortCorner, portPresetFor, portPresetSize, portScrewHoles, type PortPreset } from "@/lib/portGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #2950: the audio and front-panel parts of a computer case in the Port opening's list -
 * a 3.5 mm audio jack, an RCA (coaxial S/PDIF) jack and the panel push buttons as round holes, and
 * a Toslink (optical S/PDIF) module's nose with the hole for its screw above it.
 */

const ROUND: Array<[PortPreset, number]> = [["audioJack35", 6], ["rca", 9.93], ["button12", 12.2], ["button16", 16.2], ["button19", 19.2], ["button22", 22.3]];

function port(preset: PortPreset, fields: Partial<WorkplaneShape> = {}, clearance = 0): WorkplaneShape {
  const size = portPresetSize(preset, clearance);
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "port")!;
  return { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, { width: size.width, depth: 8, height: size.height, cornerFillet: size.corner, portProfile: size.profile }), portClearance: clearance || undefined, ...fields } as WorkplaneShape;
}

describe("the audio and front-panel sockets", () => {
  it("sit in the list after RJ45, before the model plugs, the D-Sub and the Powerpoles", () => {
    const at = PORT_PRESET_ORDER.indexOf("rj45");
    expect(PORT_PRESET_ORDER.slice(at + 1, at + 8)).toEqual(["audioJack35", "rca", "toslink", "button12", "button16", "button19", "button22"]);
    expect(PORT_PRESET_ORDER[at + 8]).toBe("xt30");
  });

  it("are round holes of the makers' panel sizes, fully round and known again as themselves", () => {
    for (const [key, diameter] of ROUND) {
      const preset = PORT_PRESETS[key];
      expect(preset.width, key).toBeCloseTo(diameter, 9);
      expect(preset.height, key).toBeCloseTo(diameter, 9);
      expect(preset.corner, key).toBeCloseTo(diameter / 2, 9);
      expect(preset.profile, key).toBe("rounded");
      expect(preset.screwHoles, key).toBeUndefined();
      expect(portPresetFor(diameter, diameter, diameter / 2, "rounded"), key).toBe(key);
      // with extra room the list still shows the socket
      const grown = portPresetSize(key, 0.3);
      expect(portPresetFor(grown.width, grown.height, grown.corner, grown.profile, 0.3), key).toBe(key);
      expect(grown.corner, key).toBeCloseTo(grown.width / 2, 9);
    }
  });

  it("Toslink: the 9.5 x 8.2 mm nose with 0.25 mm all round, corners R 0.5", () => {
    const toslink = PORT_PRESETS.toslink;
    expect(toslink.width).toBeCloseTo(10, 9);
    expect(toslink.height).toBeCloseTo(8.7, 9);
    expect(toslink.corner).toBeCloseTo(0.5, 9);
    expect(toslink.corner).toBeLessThanOrEqual(maxPortCorner(toslink.width, toslink.height, "rounded"));
    expect(portPresetFor(10, 8.7, 0.5, "rounded")).toBe("toslink");
  });

  it("no two sockets share one outline, so each is known again", () => {
    const seen = new Map<string, PortPreset>();
    for (const key of PORT_PRESET_ORDER) {
      const size = portPresetSize(key);
      const id = [size.profile, size.width.toFixed(3), size.height.toFixed(3), size.corner.toFixed(3)].join("|");
      expect(seen.get(id), key).toBeUndefined();
      seen.set(id, key);
      expect(portPresetFor(size.width, size.height, size.corner, size.profile), key).toBe(key);
    }
  });

  it("have an exact body: one outline of arcs and straight sides", () => {
    for (const key of ["audioJack35", "rca", "toslink", "button22"] as PortPreset[]) {
      const profile = cadModifierProfileForShape(port(key));
      expect(profile, key).not.toBeNull();
      expect(profile!.loops, key).toHaveLength(1);
    }
  });
});

describe("the Toslink's screw hole", () => {
  it("is one 3.2 mm hole 10 mm above the middle, grown by the clearance", () => {
    expect(portScrewHoles("toslink")).toEqual({ spacing: 0, diameter: 3.2, above: 10 });
    expect(portScrewHoles("toslink", 0.3)!.diameter).toBeCloseTo(3.8, 9);
    expect(portScrewHoles("toslink", 0.3)!.above).toBe(10);
    expect(screwHolesOfPort(port("toslink"))).toEqual({ spacing: 0, diameter: 3.2, above: 10 });
  });

  it("stands in the middle of the width, 10 mm above the opening's middle, as deep as it", () => {
    const opening = port("toslink", { x: 10, z: -4, elevation: 2 });
    const holes = portScrewHoleShapes(opening);
    expect(holes).toHaveLength(1);
    const [hole] = holes;
    expect(hole.hole).toBe(true);
    expect(hole.width).toBeCloseTo(3.2, 9);
    expect(hole.height).toBeCloseTo(3.2, 9);
    expect(hole.cornerFillet).toBeCloseTo(1.6, 9);
    expect(hole.depth).toBeCloseTo(8, 9);
    expect(hole.x).toBeCloseTo(10, 9);
    expect(hole.z).toBeCloseTo(-4, 9);
    expect((hole.elevation ?? 0) + hole.height / 2).toBeCloseTo(2 + 8.7 / 2 + 10, 9);
  });

  it("keeps its place when the opening grows with extra room", () => {
    const tight = port("toslink", { elevation: 5 });
    const roomy = port("toslink", { elevation: 5 - 0.3 }, 0.3);
    const [a] = portScrewHoleShapes(tight);
    const [b] = portScrewHoleShapes(roomy);
    expect((b.elevation ?? 0) + b.height / 2).toBeCloseTo((a.elevation ?? 0) + a.height / 2, 9);
  });

  it("turns with the opening: turned about the upright, the hole stays above its middle", () => {
    const [hole] = portScrewHoleShapes(port("toslink", { x: 0, z: 0, elevation: 0, rotation: 90 }));
    expect(hole.rotation).toBe(90);
    expect(hole.x).toBeCloseTo(0, 9);
    expect(hole.z).toBeCloseTo(0, 9);
    expect((hole.elevation ?? 0) + hole.height / 2).toBeCloseTo(8.7 / 2 + 10, 9);
  });

  it("comes with the opening as one hole group named Toslink", () => {
    const group = portWithScrewHolesGroup(port("toslink", { x: 10, z: -4, elevation: 2 }))!;
    expect(group.name).toBe("Toslink");
    expect(group.hole).toBe(true);
    expect(group.groupedShapes).toHaveLength(2);
    expect(group.width).toBeCloseTo(10, 6);
    // from the opening's bottom to the top of the hole
    expect(group.height).toBeCloseTo(8.7 / 2 + 10 + 1.6, 6);
    expect(group.elevation).toBeCloseTo(2, 6);
    expect(portWithScrewHolesGroup(port("dsub9"))!.name).toBe("D-Sub 9");
    expect(portWithScrewHolesGroup(port("button22"))).toBeNull();
  });
});

describe("a socket's group with its screw holes keeps the opening's settings", () => {
  it("finds the opening inside a Toslink or D-Sub group, where it stands", () => {
    for (const key of ["toslink", "dsub9"] as PortPreset[]) {
      const opening = port(key, { x: 10, z: -4, elevation: 2 });
      const inside = portOfScrewHoleGroup(portWithScrewHolesGroup(opening)!)!;
      expect(inside, key).not.toBeNull();
      expect(inside.kind).toBe("port");
      expect(portPresetFor(inside.width ?? inside.size, inside.height, inside.cornerFillet, inside.portProfile), key).toBe(key);
      expect(inside.x).toBeCloseTo(10, 6);
      expect(inside.z).toBeCloseTo(-4, 6);
      expect(inside.elevation ?? 0).toBeCloseTo(2, 6);
    }
  });

  it("is nothing for other groups", () => {
    const a = { ...port("button22"), hole: true };
    const b = { ...port("button12", { x: 30 }), hole: true };
    expect(portOfScrewHoleGroup(groupedShape([a, b]))).toBeNull();
    expect(portOfScrewHoleGroup(port("toslink"))).toBeNull();
    expect(portOfScrewHoleGroup({ ...portWithScrewHolesGroup(port("toslink"))!, locked: true })).toBeNull();
  });

  it("another socket chosen: the opening alone where it stood, without the screw hole", () => {
    const group = portWithScrewHolesGroup(port("toslink", { x: 10, z: -4, elevation: 2 }))!;
    const size = portPresetSize("button22");
    const changed = changedPortOfScrewHoleGroup(group, { width: size.width, size: size.width, height: size.height, cornerFillet: size.corner, portProfile: size.profile })!;
    expect(changed.kind).toBe("port");
    expect(changed.groupedShapes).toBeUndefined();
    expect(changed.hole).toBe(true);
    expect(portPresetFor(changed.width ?? changed.size, changed.height, changed.cornerFillet, changed.portProfile)).toBe("button22");
    expect(changed.x).toBeCloseTo(10, 6);
  });

  it("D-Sub chosen in a Toslink group: a D-Sub group with its two holes; extra room keeps the Toslink and its hole", () => {
    const group = portWithScrewHolesGroup(port("toslink"))!;
    const dsub = portPresetSize("dsub9");
    const asDsub = changedPortOfScrewHoleGroup(group, { width: dsub.width, size: dsub.width, height: dsub.height, cornerFillet: dsub.corner, portProfile: dsub.profile })!;
    expect(asDsub.name).toBe("D-Sub 9");
    expect(asDsub.groupedShapes).toHaveLength(3);
    const roomy = portPresetSize("toslink", 0.3);
    const grown = changedPortOfScrewHoleGroup(group, { width: roomy.width, size: roomy.width, height: roomy.height, cornerFillet: roomy.corner, portClearance: 0.3 })!;
    expect(grown.name).toBe("Toslink");
    expect(grown.groupedShapes).toHaveLength(2);
    expect(portOfScrewHoleGroup(grown)!.portClearance).toBe(0.3);
  });

  it("stays the same object through one change after the other, and keeps a name given by hand", () => {
    const group = { ...portWithScrewHolesGroup(port("toslink"))!, name: "Optical out" };
    const deeper = changedPortOfScrewHoleGroup(group, { depth: 12 })!;
    const deeperStill = changedPortOfScrewHoleGroup(deeper, { depth: 14 })!;
    expect(deeperStill.id).toBe(group.id);
    expect(deeperStill.name).toBe("Optical out");
    const size = portPresetSize("button22");
    const alone = changedPortOfScrewHoleGroup(deeperStill, { width: size.width, size: size.width, height: size.height, cornerFillet: size.corner, portProfile: size.profile })!;
    expect(alone.id).toBe(group.id);
    expect(alone.name).toBe("Optical out");
  });

  it("stays hidden with its parts shown inside, keeps the group's own formulas, and a solid one is no opening", () => {
    const group = { ...portWithScrewHolesGroup(port("toslink"))!, hidden: true, formulas: { x: "5*2", length: "10+2" } };
    const changed = changedPortOfScrewHoleGroup(group, { depth: 14 })!;
    expect(changed.hidden).toBe(true);
    expect(changed.groupedShapes!.every((part) => !part.hidden)).toBe(true);
    expect(changed.formulas).toEqual({ x: "5*2" });
    expect(portOfScrewHoleGroup({ ...group, hole: false })).toBeNull();
    const fromHidden = portWithScrewHolesGroup({ ...port("toslink"), hidden: true })!;
    expect(fromHidden.hidden).toBe(true);
    expect(fromHidden.groupedShapes!.every((part) => !part.hidden)).toBe(true);
  });
});
