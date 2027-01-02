import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { cookieCutterStampMeshes, normalizeCookieCutterOptions, STAMP_PEG_SIZES, stampHandleProfiles, stampPegPolygon, stampPocketPolygon } from "@/lib/cookieCutter";
import type { SketchProfile } from "@/types/layerling";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

type Loop = Array<[number, number]>;

/**
 * Whether the peg, turned by `degrees` and pushed about freely, lies in the pocket. Both are convex: the peg may move so far
 * past each side of the pocket as its own furthest corner leaves, and some move has to satisfy all sides at once.
 */
function fits(peg: Loop, pocket: Loop, degrees: number): boolean {
  const angle = (degrees * Math.PI) / 180;
  const turned = peg.map(([x, z]) => [x * Math.cos(angle) - z * Math.sin(angle), x * Math.sin(angle) + z * Math.cos(angle)]);
  const sides = pocket.map(([x, z], index) => {
    const [nextX, nextZ] = pocket[(index + 1) % pocket.length];
    const length = Math.hypot(nextX - x, nextZ - z);
    const nx = (nextZ - z) / length;
    const nz = (x - nextX) / length;
    return { nx, nz, room: nx * x + nz * z - Math.max(...turned.map(([px, pz]) => nx * px + nz * pz)) };
  });
  return sides.some((a, index) => sides.slice(index + 1).some((b) => {
    const det = a.nx * b.nz - a.nz * b.nx;
    if (Math.abs(det) < 1e-9) return false;
    const x = (a.room * b.nz - b.room * a.nz) / det;
    const z = (a.nx * b.room - b.nx * a.room) / det;
    return sides.every((side) => side.nx * x + side.nz * z <= side.room + 1e-9);
  }));
}

describe("Audit gp57-20: the handle's peg goes in one way round only, at every fit", () => {
  let runtime: ManifoldToplevel;
  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  it("does not let a turned peg in, however it is pushed about or tilted", () => {
    const largest = normalizeCookieCutterOptions({ stampPocketFit: 9 }).stampPocketFit;
    for (const pegSize of STAMP_PEG_SIZES) {
      for (const fit of [0, 0.15, 0.25, 0.35, 0.4, 0.5, largest]) {
        const peg = stampPegPolygon(pegSize, fit);
        const pocket = stampPocketPolygon(pegSize, fit);
        expect(fits(peg, pocket, 0), `${pegSize} mm peg, ${fit} mm`).toBe(true);
        for (const turn of [90, 180, 270]) {
          for (let tilt = -12; tilt <= 12; tilt += 0.5) expect(fits(peg, pocket, turn + tilt), `${pegSize} mm peg, ${fit} mm, turned ${turn + tilt}°`).toBe(false);
        }
      }
    }
  });

  it("keeps the peg and the pocket of the usual 0.15 mm to the digit", () => {
    for (const [pegSize, cut] of [[8, 2.4], [6, 1.8], [5, 1.5], [4, 1.2]]) {
      const h = pegSize / 2;
      const H = h + 0.15;
      const K = h - cut + 0.15 * (Math.SQRT2 - 1);
      expect(stampPegPolygon(pegSize, 0.15)).toEqual([[-h, -h], [h, -h], [h, h - cut], [h - cut, h], [-h, h]]);
      expect(stampPocketPolygon(pegSize, 0.15)).toEqual([[-H, -H], [H, -H], [H, K], [K, H], [-H, H]]);
    }
  });

  it("gives the built handle the same cut corner as its pocket", () => {
    const side = 5.4;
    const source: SketchProfile = {
      points: [[-side, -side], [side, -side], [side, side], [-side, side]].map(([x, z], index) => ({ id: `p${index}`, x, z, mode: "corner" as const })),
      segments: [0, 1, 2, 3].map((index) => ({ id: `s${index}`, startId: `p${index}`, endId: `p${(index + 1) % 4}`, kind: "line" as const })),
    };
    const { plan, handles } = cookieCutterStampMeshes(runtime, source, normalizeCookieCutterOptions({ stamp: true, mirror: false, stampClearance: 0.4, stampPocketFit: 0.5 }));
    const pocket = plan.plates[0].pocket!;
    expect(pocket.pegSize).toBeLessThan(6);
    const room = pocket.profile.points.map((point): [number, number] => [point.x - pocket.x, point.z - pocket.z]);
    const { positions } = handles[0];
    const top = Math.max(...positions.filter((_, index) => index % 3 === 1));
    const built: Loop = [];
    for (let index = 0; index < positions.length; index += 3) if (positions[index + 1] > top - 1e-4) built.push([positions[index], positions[index + 2]]);
    const drawn = stampHandleProfiles(pocket.pegSize, pocket.pegHeight, pocket.neckHeight, 0.5).peg.points.map((point): [number, number] => [point.x, point.z]);
    for (const peg of [built, drawn]) {
      expect(fits(peg, room, 0)).toBe(true);
      for (const turn of [90, 180, 270]) expect(fits(peg, room, turn)).toBe(false);
    }
  });

  it("gives the editor's handle the chosen fit, and names the true range to an assistant", () => {
    expect(readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8")).toContain("platePlan.pocket.neckHeight, options.stampPocketFit)");
    expect(tools.find((tool) => tool.name === "layerling_cookie_cutter")!.description).toContain("stampPocketFit (0-0.5, default 0.15");
  });
});
