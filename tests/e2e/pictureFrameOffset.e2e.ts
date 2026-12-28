import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { JoinType } from "occt-wasm";
import { cad, exact } from "./exactBodyChecks";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshOffsetPositions, offersMeshFallback } from "@/lib/meshOffset";
import { clearPictureFrameCache, pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import { pictureFrameStopsOffset, type PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { offsetSolid } from "@/lib/cadShell";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

function frame(pictureFrame: PictureFrameSettings): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "pictureFrame")!;
  return { ...makeShapeFromAsset(asset), id: "frame", ...pictureFrameNaturalSize(pictureFrame), pictureFrame, hole: false } as WorkplaneShape;
}

// The kernel worked for up to two minutes on the mitred corners of a square frame with a curved profile, the one it starts with
// among them, before it refused: it now gets 10 s there (GP34 leftover).
describe("offsetting a picture frame", () => {
  let runtime: Awaited<ReturnType<typeof manifoldModule>>;
  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    clearPictureFrameCache();
  });

  it("has the mesh way ready for every square frame, the hinge that closes flat included", async () => {
    for (const settings of [{}, { pictures: "joined" }, { pictures: "hinge" }, { pictures: "hinge", hingeFlat: true }] as PictureFrameSettings[]) {
      expect(offersMeshFallback(frame(settings)), JSON.stringify(settings)).toBe(true);
    }
    const shape = frame({ pictures: "hinge", hingeFlat: true });
    const made = await meshOffsetPositions(shape, 1, false, runtime);
    if (!("positions" in made)) throw new Error(JSON.stringify(made));
    const reach = [0, 1, 2].map((axis) => {
      const along = made.positions.filter((_, index) => index % 3 === axis);
      return along.reduce((most, value) => Math.max(most, value), -Infinity) - along.reduce((least, value) => Math.min(least, value), Infinity);
    });
    expect(reach[0]).toBeCloseTo(shape.width + 2, 1);
    expect(reach[1]).toBeCloseTo(shape.height + 2, 1);
    expect(reach[2]).toBeCloseTo(shape.depth! + 2, 1);
  }, 120_000);

  it("leaves a rounded and an oval frame to the kernel, which grows them exactly", () => {
    for (const outline of ["rounded", "oval"] as const) {
      const shape = frame({ outline });
      expect(offersMeshFallback(shape), outline).toBe(false);
      const mark = cad.checkpoint();
      try {
        const grown = cad.offset(exact(shape), 1, 1e-6, JoinType.Arc);
        expect(cad.isValid(grown), outline).toBe(true);
      } finally {
        cad.releaseSince(mark);
      }
    }
  }, 120_000);

  it("leaves the frames the kernel can do to it, and only gives up early on the others", () => {
    for (const profile of ["ogee", "channel", "astragal"] as const) expect(pictureFrameStopsOffset({ profile }), profile).toBe(true);
    for (const profile of ["flat", "bevel", "rising", "steps", "bead", "cove"] as const) expect(pictureFrameStopsOffset({ profile }), profile).toBe(false);
    expect(pictureFrameStopsOffset({})).toBe(true);
    for (const outline of ["rounded", "arch", "oval"] as const) expect(pictureFrameStopsOffset({ outline }), outline).toBe(false);
    for (const profile of ["flat", "steps"] as const) {
      const mark = cad.checkpoint();
      try {
        expect(cad.isValid(offsetSolid(cad, exact(frame({ profile })), 1, false, "round")), profile).toBe(true);
      } finally {
        cad.releaseSince(mark);
      }
    }
  }, 120_000);

  it("says a frame that ran out of its short time is refused, so the mesh way takes over", () => {
    const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editor).toContain("limitMs: limitMs ?? frameLimitMs");
    // Sides only has no mesh way: what the kernel does slowly would be refused.
    expect(editor).toContain('const frameStops = !sideways && source.kind === "pictureFrame"');
    expect(editor).toContain('if (frameStops && error instanceof Error && error.message.includes("Timed out waiting for the CAD worker")) error.message = "This body cannot be grown');
  });
});
