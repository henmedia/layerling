import { describe, expect, it } from "vitest";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { DEFAULT_SURFACE_TEXTURE, normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp35-22: mcpShapeSummary strips raw surfaceTexture payloads", () => {
  const baseBox = (): WorkplaneShape => canonicalizeShape({
    id: "box-1",
    kind: "box",
    name: "Box",
    x: 0,
    z: 0,
    elevation: 0,
    width: 40,
    depth: 40,
    height: 40,
    size: 40,
    rotation: 0,
    color: "#cc8844",
  } as WorkplaneShape);

  it("summarizes imageOwn as { width, height } without raw base64 data or outline", () => {
    const rawPixels = new Uint8Array(64 * 64).fill(180);
    const data = Buffer.from(rawPixels).toString("base64");
    const texture = normalizeSurfaceTexture({
      ...DEFAULT_SURFACE_TEXTURE,
      pattern: "image",
      image: "own",
      imageOwn: { width: 64, height: 64, data, outline: [[0, 0, 10, 0, 10, 10, 0, 10]] },
    });
    const summary = mcpShapeSummary({ ...baseBox(), surfaceTexture: texture });
    const shown = summary.surfaceTexture as Record<string, unknown>;
    expect(shown.imageOwn).toEqual({ width: 64, height: 64 });
    expect(JSON.stringify(summary)).not.toContain(data);
    expect(shown).not.toHaveProperty("textOutline");
  });

  it("omits raw textOutline polygon arrays from text surface textures", () => {
    const texture = normalizeSurfaceTexture({
      ...DEFAULT_SURFACE_TEXTURE,
      pattern: "text",
      textContent: "HELLO",
      textOutline: [[0, 0, 5, 0, 5, 10, 0, 10], [8, 0, 13, 0, 13, 10, 8, 10]],
    });
    const summary = mcpShapeSummary({ ...baseBox(), surfaceTexture: texture });
    const shown = summary.surfaceTexture as Record<string, unknown>;
    expect(shown).not.toHaveProperty("textOutline");
    expect(shown.imageOwn).toBeNull();
    expect(shown.textContent).toBe("HELLO");
  });
});
