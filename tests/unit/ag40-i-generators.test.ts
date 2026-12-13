import { beforeAll, describe, expect, it } from "vitest";
import { loadTextFonts } from "@/lib/textFonts";
import { createTextGeometry } from "@/lib/textGeometry";
import { GRATING_PLATFORM_MAX_POST_GAPS, gratingPlatformLayout } from "@/lib/gratingPlatform";
import type { WorkplaneShape } from "@/types/layerling";

const text = (segments: number): WorkplaneShape => ({
  id: "t", name: "Text", kind: "text", color: "#ff0000", x: 0, z: 0, size: 40, width: 40, depth: 20, height: 10, rotation: 0,
  text: "AB", bevel: 2, segments,
});

const positions = (shape: WorkplaneShape) => Array.from(createTextGeometry(shape).getAttribute("position").array as Float32Array);

describe("round 40, fork I: text bevel segments", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  it("caps the bevel segments at the 24 the properties field offers", () => {
    const capped = positions(text(24));
    // A saved design or an MCP call with far more made millions of triangles before.
    expect(positions(text(5000))).toEqual(capped);
  });

  it("keeps every value the field offers as it was", () => {
    expect(positions(text(0)).length).toBe(positions(text(1)).length);
    expect(positions(text(7)).length).toBeGreaterThan(positions(text(1)).length);
  });
});

describe("round 40, fork I: grating platform posts", () => {
  const rails = { platformRailFront: true, platformRailBack: true, platformRailLeft: true, platformRailRight: true };
  const postsPerRun = (fields: Record<string, unknown>) =>
    (gratingPlatformLayout(fields as never) as unknown as { runs: { posts: unknown[] }[] }).runs.map((run) => run.posts.length);

  it("keeps the posts as set up to the cap", () => {
    // 500 mm with a post every 6 mm and every 2 mm: as before.
    expect(Math.max(...postsPerRun({ platformLength: 500, platformWidth: 500, platformPostSpacing: 6, platformRailThickness: 0.05, ...rails }))).toBe(85);
    expect(Math.max(...postsPerRun({ platformLength: 500, platformWidth: 500, platformPostSpacing: 2, platformRailThickness: 0.05, ...rails }))).toBe(251);
  });

  it("caps a run at GRATING_PLATFORM_MAX_POST_GAPS gaps, where the kernel took minutes to join them", () => {
    const runs = postsPerRun({ platformLength: 500, platformWidth: 500, platformPostSpacing: 0.5, platformRailThickness: 0.05, ...rails });
    expect(Math.max(...runs)).toBe(GRATING_PLATFORM_MAX_POST_GAPS + 1);
  });
});
