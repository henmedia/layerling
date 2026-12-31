import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { OcctKernel } from "occt-wasm";
import { openMeshEdges } from "@/lib/cadInnerCorners";
import { offsetSolid } from "@/lib/cadShell";
import { unevenFilletSolid } from "@/lib/cadUnevenFillet";

const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
const fixturePath = join(dirname(fileURLToPath(import.meta.url)), "../fixtures/gp46-15-shrunk-prism-open-mesh.brep");

describe("Audit gp46-15: reject shrink offset that opens mesh edges on an offset surface", () => {
  it("refuses shrinking a prism whose offset B-spline leaves an unmeshed side face (seed 336)", async () => {
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
    const mark = cad.checkpoint();
    try {
      const raw = cad.fromBREP(readFileSync(fixturePath, "utf8"));
      const solid = cad.unifySameDomain(cad.simplify(raw));
      expect(openMeshEdges(cad, cad.copy(solid))).toBe(0);
      expect(() => offsetSolid(cad, solid, 0.7, true, "round")).toThrow("cannot be grown or shrunk");
    } finally {
      cad.releaseSince(mark);
    }
  }, 60_000);

  it("still allows a clean shrink offset on a body with an uneven-fillet B-spline face", async () => {
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
    const mark = cad.checkpoint();
    try {
      const box = cad.makeBox(30, 30, 30);
      const edges = cad.getSubShapes(box, "edge");
      const filleted = unevenFilletSolid(cad, box, [edges[0]], 2, 1);
      const shrunk = offsetSolid(cad, filleted, 0.5, true, "round");
      expect(cad.isValid(shrunk)).toBe(true);
      expect(cad.getVolume(shrunk)).toBeLessThan(cad.getVolume(filleted));
      expect(openMeshEdges(cad, cad.copy(shrunk))).toBe(0);
    } finally {
      cad.releaseSince(mark);
    }
  }, 60_000);
});
