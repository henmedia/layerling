import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { outlineOffsetPlan, outlineOffsetShape } from "@/lib/outlineOffset";
import { normalizeTagCable } from "@/lib/tagCable";
import { offsetCableSection } from "@/lib/tagCableOffset";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Edge cases of the cable-channel offset found in cross-read:
 * 1. A tag whose height is below the channel's teardrop top has an open slot through its top; offsetCableSection
 *    must return null instead of closing a solid roof across the split.
 * 2. When distance >= radius ("gone") or the channel cuts away the entire underside, outlineOffsetPlan must still
 *    check the cut body's vertical bounds and growsPastItsCorners instead of resurrecting removed geometry.
 * 3. When the channel breaks out through the front/back walls and detaches the bottom lips, outward offset must
 *    step back instead of fusing the disconnected pieces with fake side walls.
 * 4. When shrinking trims the bottom (or top when turned over) lips away so the solid's height is smaller than
 *    plan.height, outlineOffsetShape must keep its true vertical placement and accept the exact BREP in builtAsPlanned.
 */

const usb = normalizeTagCable({ diameter: 4, grip: 1, play: 0.2 })!;

let runtime: Awaited<ReturnType<typeof getManifoldRuntime>>;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(resolve("apps/web/public") + "/").href);
  runtime = await getManifoldRuntime();
  await loadTextFonts();
}, 60_000);

function narrowPlate(depth: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "np",
    name: "NarrowPlate",
    kind: "text",
    text: "A",
    font: "Sans",
    color: "#2266cc",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    width: 20,
    depth,
    size: 20,
    height: 8,
    textPlate: true,
    textCable: usb,
    ...extra,
  };
}

describe("Audit gp35r-B cross-read: cable tag offset guards and vertical placement", () => {
  it("refuses offsetCableSection when the original channel reaches or breaks through the top", () => {
    // usb channel teardrop top is middle + radius * sqrt(2) = 1.4697 + 2.1 * 1.4142 = 4.4395 mm.
    expect(offsetCableSection(usb, 3.5, 0.5, false, "round")).toBeNull();
    expect(offsetCableSection(usb, 2.0, 1.5, false, "round")).toBeNull();
    expect(offsetCableSection(usb, 2.0, 2.3, false, "round")).toBeNull();
    expect(offsetCableSection(usb, 4.44, 0.5, false, "round")).toBeNull();
  });

  it("refuses outlineOffsetPlan when the channel removed the entire underside (both gone and shrink)", () => {
    // depth 2.5 < opening 3.0: withTagCableChannel cuts away the whole underside up to y = 3.19 mm and
    // bufferGeometryToMeshData drops the remaining roof down to y = [0, 4.81].
    const eaten = narrowPlate(2.5);
    expect(outlineOffsetPlan(runtime, eaten, 2.3, false, "round", false, true)).toBeNull();
    expect(outlineOffsetPlan(runtime, eaten, 0.2, true, "round", false, true)).toBeNull();
  });

  it("refuses outward outlineOffsetPlan when the channel breaks through side walls and detaches bottom lips", () => {
    // depth 3.6 < diameter 4.2: the channel cuts out through both front and back walls, detaching the bottom lips.
    const sideBroken = narrowPlate(3.6);
    expect(outlineOffsetPlan(runtime, sideBroken, 0.5, false, "round", false, true)).toBeNull();
    expect(outlineOffsetPlan(runtime, sideBroken, 1.5, false, "round", false, true)).toBeNull();
    expect(outlineOffsetPlan(runtime, sideBroken, 2.3, false, "round", false, true)).toBeNull();
  });

  it("keeps true elevation and exact BREP when shrinking trims off the bottom or top lips", async () => {
    const plate = narrowPlate(3.6);
    const plan = outlineOffsetPlan(runtime, plate, 0.2, true, "round", false, true);
    expect(plan).not.toBeNull();

    // Build a fake exact body matching the plan's actual trimmed mesh dimensions and volume.
    const extrude = async () => {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i + 2 < plan!.positions.length; i += 3) {
        minX = Math.min(minX, plan!.positions[i]); maxX = Math.max(maxX, plan!.positions[i]);
        minY = Math.min(minY, plan!.positions[i + 1]); maxY = Math.max(maxY, plan!.positions[i + 1]);
        minZ = Math.min(minZ, plan!.positions[i + 2]); maxZ = Math.max(maxZ, plan!.positions[i + 2]);
      }
      const loose: number[] = [];
      for (let i = 0; i < plan!.indices.length; i++) {
        const v = plan!.indices[i] * 3;
        loose.push(plan!.positions[v], plan!.positions[v + 1], plan!.positions[v + 2]);
      }
      return {
        id: "exact",
        name: "Mesh",
        kind: "mesh" as const,
        color: "#2266cc",
        x: (minX + maxX) / 2,
        z: (minZ + maxZ) / 2,
        elevation: minY,
        rotation: 0,
        width: maxX - minX,
        depth: maxZ - minZ,
        height: maxY - minY,
        size: Math.max(maxX - minX, maxZ - minZ),
        cadBrep: "MOCK_BREP",
        importedMesh: { positions: loose, baseWidth: maxX - minX, baseDepth: maxZ - minZ, baseHeight: maxY - minY, triangleCount: plan!.indices.length / 3, sourceFormat: "json" as const },
      } satisfies WorkplaneShape;
    };

    const upright = await outlineOffsetShape(plate, 0.2, true, "round", false, extrude, true);
    expect(upright).not.toBeNull();
    // Original roof top is y = 8 -> shrunk top must be 7.80; channel circle r = 2.3 at z = ±1.6 gives y = 1.4697 + sqrt(2.3^2 - 1.6^2) = 3.122.
    expect(upright!.elevation ?? 0).toBeCloseTo(3.122, 2);
    expect((upright!.elevation ?? 0) + upright!.height).toBeCloseTo(7.8, 2);
    expect(upright!.cadBrep).toBe("MOCK_BREP");

    // Turned upside-down (mirrorY: true): flat roof is at y = 0 -> shrunk bottom must stay at y = 0.20, top trimmed to 4.878.
    const upsideDown = await outlineOffsetShape(narrowPlate(3.6, { mirrorY: true }), 0.2, true, "round", false, undefined, true);
    expect(upsideDown).not.toBeNull();
    expect(upsideDown!.elevation ?? 0).toBeCloseTo(0.2, 2);
    expect((upsideDown!.elevation ?? 0) + upsideDown!.height).toBeCloseTo(4.878, 2);
  });
});
