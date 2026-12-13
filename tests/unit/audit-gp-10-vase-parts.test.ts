import { describe, expect, it } from "vitest";
import { buildParts } from "@/lib/vase/vase-parts.mjs";
import { lidZone } from "@/lib/vase/vase-geometry.mjs";

function meshVolume(vertices: Float64Array, indices: Uint32Array): number {
  let vol = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const i0 = indices[i] * 3, i1 = indices[i + 1] * 3, i2 = indices[i + 2] * 3;
    const ax = vertices[i0], ay = vertices[i0 + 1], az = vertices[i0 + 2];
    const bx = vertices[i1], by = vertices[i1 + 1], bz = vertices[i1 + 2];
    const cx = vertices[i2], cy = vertices[i2 + 1], cz = vertices[i2 + 2];
    vol += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  }
  return vol;
}

describe("Audit 10: vase-parts edge cases", () => {
  it("stand inner lip stays positive on narrow pots", () => {
    const { parts } = buildParts({ legMode: "staender", diameter: 10, height: 40, profile: "topfSchale", quality: "entwurf" });
    const stand = parts.find((p: { id: string }) => p.id === "staender");
    expect(stand).toBeDefined();
    expect(meshVolume(stand.mesh.vertices, stand.mesh.indices)).toBeGreaterThan(0);
  });

  it("water tube is skipped cleanly when vase height leaves no room above floorTop", () => {
    const { parts, notes } = buildParts({ body: "hohl", height: 20, footHeight: 8, bottom: 10, insertMode: "roehrchen", quality: "entwurf" });
    expect(parts.find((p: { id: string }) => p.id === "roehrchen")).toBeUndefined();
    expect(notes.some((n: string) => n.includes("Wasserröhrchen"))).toBe(true);
  });

  it("lid zone and lid lip stay above z = 0 when lidDepth >= height", () => {
    const zone = lidZone({ body: "hohl", lamp: "keine", insertMode: "keine", lidMode: "schraube", height: 20, bottom: 3, footHeight: 0, lidDepth: 30 });
    expect(zone).not.toBeNull();
    expect(zone!.z0).toBeGreaterThan(0);

    const { parts } = buildParts({ body: "hohl", height: 20, bottom: 3, diameter: 60, lidMode: "stuelp", lidDepth: 30, quality: "entwurf" });
    const lid = parts.find((p: { id: string }) => p.id === "deckel");
    expect(lid).toBeDefined();
    for (let i = 2; i < lid.mesh.vertices.length; i += 3) {
      expect(lid.mesh.vertices[i]).toBeGreaterThan(0);
    }
  });
});
