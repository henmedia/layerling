import { describe, expect, it, vi } from "vitest";
import { GRIDFINITY_LIP_HEIGHT, gridfinityLabelOutsidePieces, gridfinityLabelPieces, gridfinityLabelWedgePatch, gridfinityPlan } from "@/lib/gridfinityGeometry";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { bin, cad, expectBuilt, material, meshVolume } from "./helpers/gridfinityHarness";

/*
 * The label catch (Discussion #2509) in the exact body and the mesh: on a 2 x 1 x 3 bin a ridge 0.25 mm high across the
 * back shelf's slot floor at its front edge, 71.6 mm long between the lips, and a ridge 0.15 mm high along the front
 * pocket's or wedge's back, 28.8 mm long; none without the setting.
 */

const tall = { width: 83.5, depth: 41.5, height: 21 + GRIDFINITY_LIP_HEIGHT };
const shelfPart = bin({ ...tall, gridfinityLabelSwap: true, gridfinityLabelBack: true });
const pocketPart = bin({ ...tall, gridfinityLabelOutsideFront: "wall" });
const wedgePart = { ...bin(tall), gridfinityLabelOutsideFront: "wedge" as const, depth: gridfinityLabelWedgePatch(bin(tall), { gridfinityLabelOutsideFront: "wedge" }).depth };
const caught = <T extends object>(part: T) => ({ ...part, gridfinityLabelCatch: true });
/** Both ridges at 0.45 mm, where a test needs more of them than the heights they start at give. */
const high = <T extends object>(part: T) => ({ ...caught(part), gridfinityLabelCatchShelf: 0.45, gridfinityLabelCatchWall: 0.45 });
const exactVolume = (part: Parameters<typeof gridfinityPartSolid>[1]) => Math.abs(cad.getVolume(gridfinityPartSolid(cad, part)));

describe("the label catch", () => {
  it("builds one valid solid with the mesh's volume, a ridge's volume more than without", () => {
    // The shelf's ridge: its top 0.2 mm, its foot 0.9 mm wide. The press ridge's sides stand 40 degrees from the back.
    const shelfRidge = ((0.25 * (0.2 + 0.9)) / 2) * 71.6;
    const pressRidge = (0.15 ** 2 / Math.tan((40 * Math.PI) / 180)) * 28.8;
    for (const [part, added] of [[shelfPart, shelfRidge], [pocketPart, pressRidge], [wedgePart, pressRidge]] as const) {
      const context = JSON.stringify(part);
      if (part === wedgePart) {
        // A wedge's bin is set off in its box: its volume only.
        const solid = gridfinityPartSolid(cad, caught(part));
        expect(cad.isValid(solid), context).toBe(true);
        expect(Math.abs(Math.abs(cad.getVolume(solid)) - meshVolume(caught(part))) / meshVolume(caught(part)), context).toBeLessThan(0.002);
      } else expectBuilt(caught(part));
      expect(meshVolume(caught(part)) - meshVolume(part), context).toBeCloseTo(added, 1);
      expect(exactVolume(caught(part)) - exactVolume(part), context).toBeCloseTo(added, 1);
    }
  });

  it("builds the ridges in compartments' slots, on every wall and on a tray as the mesh has them", () => {
    const parts = [
      bin({ ...tall, gridfinityLabelSwap: true, gridfinityCompartmentsX: 2, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" }, { column: 1, row: 0, side: "front" }] }),
      bin({ ...tall, gridfinityLabelOutsideBack: "wall", gridfinityLabelOutsideLeft: "wall", gridfinityLabelOutsideRight: "wall" }),
      bin({ width: 120, depth: 80, height: 30, gridfinityType: "tray", gridfinityLip: false, gridfinityLabelSwap: true, gridfinityLabelBack: true, gridfinityLabelOutsideFront: "wall" }),
    ];
    for (const part of parts) {
      expectBuilt(high(part));
      // A ridge is far under the volume's tolerance on a whole bin, so what the ridges add is compared by itself.
      const added = meshVolume(high(part)) - meshVolume(part);
      expect(added, JSON.stringify(part)).toBeGreaterThan(5);
      expect(exactVolume(high(part)) - exactVolume(part), JSON.stringify(part)).toBeCloseTo(added, 1);
    }
  });

  it("builds the lowest and the highest ridges, on the shortest label too", () => {
    const short = { ...pocketPart, gridfinityLabelOutsideLengthFront: 10, gridfinityLabelOutsideWidthFront: 4 };
    for (const part of [shelfPart, pocketPart, wedgePart, short]) {
      for (const height of [0.1, 0.6]) {
        const ridged = { ...caught(part), gridfinityLabelCatchShelf: height, gridfinityLabelCatchWall: height };
        const solid = gridfinityPartSolid(cad, ridged);
        expect(cad.isValid(solid), JSON.stringify(ridged)).toBe(true);
        expect(Math.abs(cad.getVolume(solid)) - exactVolume(part), JSON.stringify(ridged)).toBeCloseTo(meshVolume(ridged) - meshVolume(part), 1);
      }
      expect(exactVolume({ ...caught(part), gridfinityLabelCatchShelf: 0, gridfinityLabelCatchWall: 0 })).toBeCloseTo(exactVolume(part), 6);
    }
  });

  it("leaves a shelf's front one face, and joins a wedge's pull as well as its ridge", () => {
    // A ridge shows its slope, its top, its ramp and its two ends: 5 faces more, the slot's floor and front not split.
    const faces = (part: typeof shelfPart) => cad.getSubShapes(gridfinityPartSolid(cad, part), "face").length;
    expect(faces(high(shelfPart)) - faces(shelfPart)).toBe(5);
    const pulled = { ...wedgePart, gridfinityLabelWedgePullFront: 3 };
    expect(exactVolume(high(pulled)) - exactVolume(pulled)).toBeCloseTo(exactVolume(high(wedgePart)) - exactVolume(wedgePart), 1);
  });

  it("throws when the kernel loses one of the ridges or a pull, rather than build without it", () => {
    const pulled = { ...wedgePart, gridfinityLabelWedgePullFront: 3 };
    const fuseAll = cad.fuseAll.bind(cad);
    // The pull is 11 to 200 mm³, the wedge far over it.
    const noPull = vi.spyOn(cad, "fuseAll").mockImplementation((shapes) => fuseAll([shapes[0], ...shapes.slice(1).filter((shape) => Math.abs(cad.getVolume(shape)) > 200)]));
    try {
      expect(() => gridfinityPartSolid(cad, high(pulled))).toThrow("pulls could not be joined");
    } finally {
      noPull.mockRestore();
    }
    // The second of two ridges, the first joined as it should be, and a wedge's only one, its pull joined before it.
    const fuse = cad.fuse.bind(cad);
    for (const [part, lost] of [[{ ...pocketPart, gridfinityLabelOutsideBack: "wall" as const }, 2], [pulled, 1]] as const) {
      let ridges = 0;
      const noRidge = vi.spyOn(cad, "fuse").mockImplementation((a, b) => {
        const ridge = Math.abs(cad.getVolume(b)) < 11;
        if (ridge) ridges += 1;
        return ridge && ridges === lost ? cad.copy(a) : fuse(a, b);
      });
      try {
        expect(() => gridfinityPartSolid(cad, high(part))).toThrow("label catches could not be joined");
        expect(ridges).toBe(lost);
      } finally {
        noRidge.mockRestore();
      }
    }
  });

  it("stands the ridge on the face the label lies against, in the room the label leaves", () => {
    // The back shelf runs towards +z: the middle of the ridge's 0.2 mm top, 0.1 + 0.45 + 0.1 mm in front of the resting
    // label's edge, over the slot's floor 1.8 mm down.
    const pieces = gridfinityLabelPieces(shelfPart)!;
    const slot = pieces.shelves.find((s) => s.slot)!.slot!;
    const z = -pieces.inside.hz + slot.back + slot.label.width + 0.65;
    const floor = pieces.top - 1.8;
    expect(material(gridfinityPartSolid(cad, shelfPart), 0, z, floor + 0.05, floor + 0.35)).toBeLessThan(1e-6);
    expect(material(gridfinityPartSolid(cad, high(shelfPart)), 0, z, floor + 0.05, floor + 0.35)).toBeGreaterThan(0.01);
    // 0.15 mm out of the front pocket's back, at the middle of the 15 mm its lips hold, and of the wedge's channel floor.
    const pocket = gridfinityLabelOutsidePieces(pocketPart)!.pockets[0];
    const { label, channel } = gridfinityLabelOutsidePieces(wedgePart)!.labelWedges[0];
    const { offset } = gridfinityPlan(wedgePart);
    const on = (k: 0 | 1 | 2) => channel.origin[k] + channel.out[k] * (channel.outline[0][1] + 0.15) + channel.down[k] * (channel.length - label.width / 2);
    for (const [part, [x, y, out]] of [[pocketPart, [0, pocket.bottom + 7.5, pocket.outline[0].z + 0.15]], [wedgePart, [on(0) + offset.x, on(1), on(2) + offset.z]]] as const) {
      expect(material(gridfinityPartSolid(cad, part), x, out, y - 0.05, y + 0.05), JSON.stringify(part)).toBeLessThan(1e-6);
      expect(material(gridfinityPartSolid(cad, high(part)), x, out, y - 0.05, y + 0.05), JSON.stringify(part)).toBeGreaterThan(0.002);
    }
  });
});
