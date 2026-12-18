import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { loadTextFonts } from "@/lib/textFonts";
import { textDisplayGeometry } from "@/lib/textFill";
import { createTextGeometry } from "@/lib/textGeometry";
import type { WorkplaneShape } from "@/types/layerling";

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);

function textShape(text: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "text-audit",
    name: "text-audit",
    kind: "text",
    color: "#3b82f6",
    x: 0,
    z: 0,
    size: 20,
    width: 120,
    depth: 20,
    height: 6,
    rotation: 0,
    text,
    ...patch,
  };
}

describe("audit gp11-04: plain text solidity check and cache", () => {
  it("keeps 200-letter plain text identical to createTextGeometry and still joins non-manifold '#' (#916)", async () => {
    await loadTextFonts();
    const runtime = await getManifoldRuntime();

    const longText = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ".repeat(6).slice(0, 200);
    const longShape = textShape(longText, { width: 240 });
    const plain = createTextGeometry(longShape);
    const first = textDisplayGeometry(longShape);
    const second = textDisplayGeometry(longShape);
    try {
      expect(first.getAttribute("position").count).toBe(plain.getAttribute("position").count);
      expect(second.getAttribute("position").count).toBe(plain.getAttribute("position").count);
    } finally {
      plain.dispose();
      first.dispose();
      second.dispose();
    }

    // Non-manifold '#' must still be caught and joined into a closed solid
    const hashShape = textShape("#", { width: 30, depth: 30 });
    const hashPlain = createTextGeometry(hashShape);
    const hashJoined = textDisplayGeometry(hashShape);
    try {
      expect(hashJoined.getAttribute("position").count).not.toBe(hashPlain.getAttribute("position").count);
      const pos = hashJoined.getAttribute("position");
      const idx = hashJoined.getIndex();
      const vertProperties = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i += 1) {
        vertProperties[i * 3] = pos.getX(i);
        vertProperties[i * 3 + 1] = pos.getY(i);
        vertProperties[i * 3 + 2] = pos.getZ(i);
      }
      const triCount = idx ? idx.count : pos.count;
      const triVerts = new Uint32Array(triCount);
      for (let i = 0; i < triCount; i += 1) triVerts[i] = idx ? idx.getX(i) : i;
      const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts, tolerance: 0.0001 });
      mesh.merge();
      const solid = runtime.Manifold.ofMesh(mesh);
      try {
        expect(solid.status()).toBe("NoError");
        expect(solid.volume()).toBeGreaterThan(0);
      } finally {
        solid.delete();
      }
    } finally {
      hashPlain.dispose();
      hashJoined.dispose();
    }
  });
});
