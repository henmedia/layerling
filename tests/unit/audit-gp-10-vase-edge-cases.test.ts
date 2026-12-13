import { describe, expect, it } from "vitest";
import { buildVase, describeVase, normalizeProfilePoints, normalizeTwistPoints } from "@/lib/vase/vase-geometry.mjs";

describe("Audit 10: vase edge cases", () => {
  it("keeps profile and twist points strictly monotonic when multiple points sit at t = 1", () => {
    const prof = normalizeProfilePoints([[0, 0.5], [1, 0.8], [1, 0.9]]);
    expect(prof).not.toBeNull();
    for (let i = 1; i < prof!.length; i += 1) {
      expect(prof![i][0]).toBeGreaterThan(prof![i - 1][0]);
    }
    const twist = normalizeTwistPoints([[0, 0], [1, 90], [1, 180]]);
    expect(twist).not.toBeNull();
    for (let i = 1; i < twist!.length; i += 1) {
      expect(twist![i][0]).toBeGreaterThan(twist![i - 1][0]);
    }
    const mesh = buildVase({ profile: "gezeichnet", profilePoints: [[0, 0.5], [1, 0.8], [1, 0.9]], twistMode: "kurve", twistPoints: [[0, 0], [1, 90], [1, 180]], quality: "entwurf" });
    expect(mesh.triangleCount).toBeGreaterThan(0);
    for (let i = 0; i < mesh.vertices.length; i += 1) {
      expect(Number.isFinite(mesh.vertices[i])).toBe(true);
    }
  });

  it("describes all relief patterns without throwing", () => {
    for (const effect of ["waben", "blaetter", "bild", "ziegel"]) {
      const desc = describeVase({ effect });
      expect(desc.name).toContain("Vase");
      expect(desc.slug.length).toBeGreaterThan(0);
    }
  });

  it("handles puck lamp cable slot taller than the vase without throwing", () => {
    const mesh = buildVase({ body: "hohl", height: 20, lamp: "puck", lampNotch: 6, lampNotchHeight: 20, quality: "entwurf" });
    expect(mesh.triangleCount).toBeGreaterThan(0);
    expect(mesh.notes.some((n: string) => n.includes("Kabelschlitz"))).toBe(true);
  });

  it("clamps pierced cutout zone below screw/snap lid without throwing", () => {
    for (const lidMode of ["schraube", "schnapp"]) {
      const mesh = buildVase({ body: "hohl", height: 100, lidMode, lidDepth: 30, cutout: "rauten", cutoutFrom: 15, cutoutTo: 90, quality: "entwurf" });
      expect(mesh.triangleCount).toBeGreaterThan(0);
    }
  });

  it("handles teapot lid when bottom + lidHeight would exceed vase height", () => {
    const mesh = buildVase({ body: "hohl", height: 40, bottom: 15, lidMode: "kanne", lidHeight: 30, quality: "entwurf" });
    expect(mesh.triangleCount).toBeGreaterThan(0);
    // All vertices stay within [0, height]
    for (let i = 2; i < mesh.vertices.length; i += 3) {
      expect(mesh.vertices[i]).toBeGreaterThanOrEqual(-1e-6);
      expect(mesh.vertices[i]).toBeLessThanOrEqual(40 + 1e-6);
    }
  });

  it("bounds base edge bevel against spoke windows on hanging lamps", () => {
    const mesh = buildVase({ profile: "schirmKegel", body: "hohl", bottom: 5, lamp: "haengend", lampSpokes: 3, baseEdge: "fase", baseEdgeSize: 5, quality: "entwurf" });
    expect(mesh.triangleCount).toBeGreaterThan(0);
  });
});
