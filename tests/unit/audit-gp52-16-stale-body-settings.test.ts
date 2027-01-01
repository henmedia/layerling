import { describe, expect, it } from "vitest";
import { bytesToBase64 } from "@/lib/lithophane/photo";
import { normalizeLithophaneSettings } from "@/lib/lithophane/settings";
import { normalizeLithophaneStandSettings } from "@/lib/lithophane/stand";
import { normalizePictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { repairSmallHolesInShape } from "@/lib/printCheckHoleRepair";
import { simplifiedMeshShape } from "@/lib/simplifiedMeshShape";
import { normalizeVaseSettings } from "@/lib/vaseSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const tetraPositions = [
  0, 0, 0, 10, 0, 0, 0, 10, 0,
  0, 0, 0, 0, 10, 0, 0, 0, 10,
  0, 0, 0, 0, 0, 10, 10, 0, 0,
  10, 0, 0, 0, 0, 10, 0, 10, 0,
];

function meshBacked(extra: Partial<WorkplaneShape>): WorkplaneShape {
  return canonicalizeShape({
    id: "body-1",
    name: "Body",
    kind: "mesh",
    color: "#cccccc",
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 40,
    depth: 40,
    height: 40,
    rotation: 0,
    importedMesh: {
      positions: new Array(900).fill(0),
      baseWidth: 40,
      baseDepth: 40,
      baseHeight: 40,
      triangleCount: 100,
      sourceFormat: "json",
    },
    ...extra,
  } as WorkplaneShape);
}

describe("plain mesh conversions drop stale lithophane, stand, frame, and vase settings", () => {
  const samplePhoto = { width: 4, height: 4, data: bytesToBase64(new Uint8Array(16).fill(128)) };

  it("simplifiedMeshShape clears lithophane, lithophaneStand, vase, and pictureFrame", () => {
    const withSettings = meshBacked({
      lithophane: normalizeLithophaneSettings({ form: "flat", photo: samplePhoto }),
      lithophaneStand: normalizeLithophaneStandSettings(undefined),
      vase: normalizeVaseSettings({ purpose: "lampe" }),
      pictureFrame: normalizePictureFrameSettings(undefined),
    });
    const simplified = simplifiedMeshShape(withSettings, tetraPositions);
    expect(simplified).not.toBeNull();
    expect(simplified!.lithophane).toBeUndefined();
    expect(simplified!.lithophaneStand).toBeUndefined();
    expect(simplified!.vase).toBeUndefined();
    expect(simplified!.pictureFrame).toBeUndefined();
  });

  it("repairSmallHolesInShape clears lithophane, lithophaneStand, vase, and pictureFrame", () => {
    // 20x20x20 box with 4x4 top grid, omitting one small interior quad so repairSmallHolesInShape patches it.
    const s = 10, n = 10, step = (2 * s) / n;
    const tris: number[] = [];
    const tri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => tris.push(...a, ...b, ...c);
    const quad = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]) => { tri(a, b, c); tri(a, c, d); };
    for (let ix = 0; ix < n; ix += 1) {
      for (let iz = 0; iz < n; iz += 1) {
        const x0 = -s + ix * step, x1 = x0 + step, z0 = -s + iz * step, z1 = z0 + step;
        quad([x0, -s, z0], [x1, -s, z0], [x1, -s, z1], [x0, -s, z1]);
      }
    }
    for (let i = 0; i < n; i += 1) {
      const a0 = -s + i * step, a1 = a0 + step;
      quad([a0, -s, s], [a1, -s, s], [a1, s, s], [a0, s, s]);
      quad([a1, -s, -s], [a0, -s, -s], [a0, s, -s], [a1, s, -s]);
      quad([s, -s, a1], [s, -s, a0], [s, s, a0], [s, s, a1]);
      quad([-s, -s, a0], [-s, -s, a1], [-s, s, a1], [-s, s, a0]);
    }
    for (let ix = 0; ix < n; ix += 1) {
      for (let iz = 0; iz < n; iz += 1) {
        if (ix === 4 && iz === 4) continue;
        const x0 = -s + ix * step, x1 = x0 + step, z0 = -s + iz * step, z1 = z0 + step;
        quad([x0, s, z1], [x1, s, z1], [x1, s, z0], [x0, s, z0]);
      }
    }
    const withSettings = meshBacked({
      importedMesh: {
        positions: tris,
        baseWidth: 20,
        baseDepth: 20,
        baseHeight: 20,
        triangleCount: tris.length / 9,
        sourceFormat: "json",
      },
      lithophane: normalizeLithophaneSettings({ form: "flat", photo: samplePhoto }),
      lithophaneStand: normalizeLithophaneStandSettings(undefined),
      vase: normalizeVaseSettings({ purpose: "lampe" }),
      pictureFrame: normalizePictureFrameSettings(undefined),
    });
    const repaired = repairSmallHolesInShape(withSettings);
    expect(repaired).not.toBeNull();
    expect(repaired!.shape.lithophane).toBeUndefined();
    expect(repaired!.shape.lithophaneStand).toBeUndefined();
    expect(repaired!.shape.vase).toBeUndefined();
    expect(repaired!.shape.pictureFrame).toBeUndefined();
  });
});
