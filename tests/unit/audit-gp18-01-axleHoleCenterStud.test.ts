import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { brickNaturalSize, brickSettings, brickStudCentres } from "@/lib/brick";
import { brickManifold, brickTriangles } from "@/lib/brickGeometry";

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

describe("Audit gp18-01: axleHole center stud must not float disconnected in the cross hole", () => {
  it("omits a center stud that sits strictly inside the central axle hole (mini scale, high play)", () => {
    const floating = brickSettings({
      brickType: "axleHole",
      brickLength: 2,
      brickWidth: 2,
      brickPlates: 1,
      brickStuds: "center",
      brickHollow: false,
      brickScale: "mini",
      brickPlay: 0.41,
    });
    const body = brickManifold(runtime, floating);
    try {
      expect(body.status()).toBe("NoError");
      const shells = body.decompose();
      try {
        expect(shells.length).toBe(1);
      } finally {
        shells.forEach((s) => s.delete());
      }
    } finally {
      body.delete();
    }
    const tris = brickTriangles(floating);
    let maxY = -Infinity;
    for (let i = 1; i < tris.length; i += 3) maxY = Math.max(maxY, tris[i]);
    expect(maxY).toBeCloseTo(brickNaturalSize(floating).height, 3);
  });

  it("keeps the center stud on valid cases that touch the body (normal scale, mini play <= 0.40, odd sizes)", () => {
    for (const fields of [
      { brickType: "axleHole" as const, brickLength: 2, brickWidth: 2, brickStuds: "center" as const, brickScale: "normal" as const, brickPlay: 0.5 },
      { brickType: "axleHole" as const, brickLength: 2, brickWidth: 2, brickStuds: "center" as const, brickScale: "mini" as const, brickPlay: 0.4 },
      { brickType: "axleHole" as const, brickLength: 3, brickWidth: 3, brickStuds: "center" as const, brickScale: "mini" as const, brickPlay: 0.5 },
      { brickType: "axleHole" as const, brickLength: 2, brickWidth: 3, brickStuds: "center" as const, brickScale: "mini" as const, brickPlay: 0.5 },
    ]) {
      const s = brickSettings(fields);
      expect(brickStudCentres(s)).toEqual([{ x: 0, z: 0 }]);
      const body = brickManifold(runtime, s);
      try {
        const shells = body.decompose();
        try {
          expect(shells.length).toBe(1);
        } finally {
          shells.forEach((p) => p.delete());
        }
      } finally {
        body.delete();
      }
    }
  });
});
