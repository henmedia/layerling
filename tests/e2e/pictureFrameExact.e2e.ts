import { describe, expect, it } from "vitest";
import { cad, stepSourceForShape, exact, stepBody, metricsMatch, verifyCut, checkEdges } from "./exactBodyChecks";
import type { WorkplaneShape } from "@/types/layerling";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { shellSolid, shellFrame } from "@/lib/cadShell";
import { cadHasSolidBody } from "@/lib/cadSolidBody";
import { pictureFrameHangerLayout } from "@/lib/pictureFrame/frameHangers";
import { pictureFrameDims } from "@/lib/pictureFrame/frameSettings";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import { PICTURE_FRAME_OUTLINES, PICTURE_FRAME_PROFILES, type PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";

function frame(pictureFrame: PictureFrameSettings = {}, changes: Partial<WorkplaneShape> = {}) {
  const asset = toolbarShapeAssets.find((a) => a.kind === "pictureFrame")!;
  return { ...makeShapeFromAsset(asset), ...pictureFrameNaturalSize(pictureFrame), pictureFrame, hole: false, ...changes };
}

describe("Picture frame as a CAD body", () => {
  it.each(PICTURE_FRAME_OUTLINES.flatMap((outline) => PICTURE_FRAME_PROFILES.map((profile) => ({ outline, profile }))))(
    "matches the mesh for %j",
    ({ outline, profile }) => {
      const mark = cad.checkpoint();
      try {
        exact(frame({ outline, profile }));
      } finally {
        cad.releaseSince(mark);
      }
    },
  );

  it.each<PictureFrameSettings>([
    { outline: "oval", artWidth: 240 },
    { outline: "arch", artWidth: 240 },
    { hangers: "two" },
    { outline: "rounded", hangers: "center" },
  ])("matches the mesh for %j", (settings) => {
    const mark = cad.checkpoint();
    try {
      exact(frame(settings));
    } finally {
      cad.releaseSince(mark);
    }
  });

  it("never substitutes a plain moulding for an edge pattern", () => {
    for (const edge of ["waves", "scallops", "pearls", "zigzag"] as const) {
      expect(cadModifierEnclosureForShape(frame({ edge }))).toBeNull();
    }
  });

  it("keeps the neck and the wider chamber behind the keyhole lip", () => {
    const shape = frame({ hangers: "center" });
    const [hole] = pictureFrameHangerLayout(shape.pictureFrame).keyholes;
    const solid = exact(shape);
    const inside = (x: number, y: number, dz: number) => cad.containsPoint(solid, { x: hole.x + x, y, z: -hole.y - dz });
    expect(inside(0, 1, 0)).toBe(false);
    expect(inside(3.2, 1, hole.travel)).toBe(true);
    expect(inside(3.2, hole.lip + 1, hole.travel)).toBe(false);
    expect(inside(0, hole.lip + hole.chamber + 0.5, hole.travel)).toBe(true);
  });

  it("keeps its requested wall on the default moulding, including the rabbet", () => {
    const frameShape = frame();
    const part = cadModifierEnclosureForShape(frameShape);
    if (part?.kind !== "pictureFrame") throw new Error("Missing frame");
    const solid = exact(frameShape);
    const wall = 1.5;
    const hollow = shellFrame(cad, solid, part, wall, "top");
    const inside = (x: number, y: number) => cad.containsPoint(hollow, { x, y, z: 0 });
    const { sightWidth, rabbet } = pictureFrameDims(frameShape.pictureFrame);
    const x = frameShape.width / 2;
    expect(inside(x - wall / 2, 4)).toBe(true);
    expect(inside(x - 2 * wall, 4)).toBe(false);
    expect(inside(x - 2 * wall, wall / 2)).toBe(true);
    expect(inside(sightWidth / 2 + 2, rabbet + wall / 2)).toBe(true);
    expect(inside(sightWidth / 2 + 2, rabbet + 2 * wall)).toBe(false);
    expect(() => shellFrame(cad, solid, part, 80, "top")).toThrow();
  });

  it("places stretched, mirrored frames with the mesh", () => {
    const mark = cad.checkpoint();
    try {
      exact(frame({ hangers: "center" }, { width: 137, depth: 156, height: 15, elevation: 3, rotation: 28, mirrorX: true }));
    } finally {
      cad.releaseSince(mark);
    }
  });

  it("carries the default moulding through STEP", async () => {
    const shape = frame();
    expect(stepSourceForShape(shape)).toBe("enclosure");
    metricsMatch(await stepBody([shape]), shape, true);
  });
  it("cuts a STEP hole, including the rabbet", () => verifyCut(frame()));
  it("can fillet, chamfer and grow an outward edge", () => checkEdges(exact(frame())));
  it("hollows the plain flat profile", () => {
    const solid = exact(frame({ profile: "flat", edgeBreak: 0 }));
    const hollow = shellSolid(cad, solid, 0.5, "top");
    expect(cadHasSolidBody(cad, hollow)).toBe(true);
    expect(cad.getVolume(hollow)).toBeLessThan(cad.getVolume(solid));
  });
});
