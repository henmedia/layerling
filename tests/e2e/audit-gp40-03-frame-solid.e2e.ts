import { describe, expect, it } from "vitest";
import { cad, exact } from "./exactBodyChecks";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import type { PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import type { WorkplaneShape } from "@/types/layerling";

function frame(pictureFrame: PictureFrameSettings = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((a) => a.kind === "pictureFrame")!;
  const own = pictureFrameNaturalSize(pictureFrame);
  return {
    ...makeShapeFromAsset(asset),
    ...own,
    size: Math.max(own.width, own.depth),
    pictureFrame,
    hole: false,
  } as WorkplaneShape;
}

describe("Audit gp40-03: portrait joined oval picture frame exact solid", () => {
  it.each<{ label: string; settings: PictureFrameSettings }>([
    {
      label: "portrait joined oval bead",
      settings: { pictures: "joined", outline: "oval", profile: "bead", profileWidth: 30, profileHeight: 18 },
    },
    {
      label: "portrait joined oval channel",
      settings: { pictures: "joined", outline: "oval", profile: "channel", profileWidth: 30, profileHeight: 18 },
    },
    {
      label: "portrait joined oval astragal",
      settings: {
        pictures: "joined",
        outline: "oval",
        profile: "astragal",
        artWidth: 96,
        artHeight: 105,
        overlap: 5,
        profileWidth: 47,
        profileHeight: 24,
        relief: 13,
        edgeBreak: 1.1,
      },
    },
    {
      label: "portrait joined oval bead with turn buttons and hanger",
      settings: {
        pictures: "joined",
        outline: "oval",
        profile: "bead",
        profileWidth: 30,
        profileHeight: 18,
        turnButtons: true,
        hangers: "top",
      },
    },
  ])("builds a valid OCCT solid for $label", ({ settings }) => {
    const mark = cad.checkpoint();
    try {
      const solid = exact(frame(settings));
      expect(cad.isValid(solid)).toBe(true);
      const subSolids = cad.getSubShapes(solid, "solid");
      expect(subSolids.length).toBeGreaterThan(0);
      for (const part of subSolids) expect(cad.isValid(part)).toBe(true);
    } finally {
      cad.releaseSince(mark);
    }
  }, 60_000);

  it("still unifies coplanar faces on a normal joined rect frame", () => {
    const mark = cad.checkpoint();
    try {
      const single = exact(frame({ pictures: "one", outline: "rect", profile: "flat" }));
      const joined = exact(frame({ pictures: "joined", outline: "rect", profile: "flat" }));
      const singleFaces = cad.getSubShapes(single, "face").length;
      const joinedFaces = cad.getSubShapes(joined, "face").length;
      expect(joinedFaces).toBeLessThan(singleFaces * 2);
    } finally {
      cad.releaseSince(mark);
    }
  }, 60_000);
});
