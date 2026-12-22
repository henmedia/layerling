import type { ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { loftBetween } from "@/lib/adapterBody";

describe("Audit gp32-01: adapterBody CrossSection cleanup on error", () => {
  it("frees the CrossSection in checkRings when area() throws", () => {
    let created = 0;
    let deleted = 0;
    class ThrowingCrossSection {
      constructor() {
        created += 1;
      }
      area(): number {
        throw new Error("simulated kernel error");
      }
      delete() {
        deleted += 1;
      }
    }
    const runtime = {
      CrossSection: ThrowingCrossSection,
    } as unknown as ManifoldToplevel;

    const sq = (y: number) => [
      new THREE.Vector3(-10, y, -10),
      new THREE.Vector3(10, y, -10),
      new THREE.Vector3(10, y, 10),
      new THREE.Vector3(-10, y, 10),
    ];

    expect(() =>
      loftBetween(runtime, sq(0), sq(20), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0), 1, 0),
    ).toThrow("simulated kernel error");
    expect(created).toBe(1);
    expect(deleted).toBe(1);
  });
});
