import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { shadePhotosFromRequest } from "@/lib/lithophane/mcp";

const ROOT = path.resolve(__dirname, "../..");

describe("Audit GP52-09: MCP photoWall validation and async photo load guards", () => {
  it("validates falsy non-null photoWall values instead of skipping shadePhotosFromRequest", async () => {
    const read = async () => { throw new Error("unexpected read"); };
    for (const bad of [false, 0, ""]) {
      await expect(shadePhotosFromRequest(bad, null, read)).rejects.toThrow(/vase\.photoWall must be an object/i);
    }
    expect(await shadePhotosFromRequest(null, null, read)).toBeNull();

    const editor = fs.readFileSync(path.join(ROOT, "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editor).toContain("if (requested?.photoWall !== undefined) requested.photoWall = await shadePhotosFromRequest(");
    expect(editor).toContain("if (requested.photoWall !== undefined) requested.photoWall = await shadePhotosFromRequest(");
  });

  it("cancels pending ShadePhotosCard photo loads on remove, sample, and blocker changes", () => {
    const card = fs.readFileSync(path.join(ROOT, "apps/web/src/components/workplane/ShadePhotosCard.tsx"), "utf8");
    expect(card).toContain("if (disabled || blocker) request.current += 1;");
    expect(card).toMatch(/data-testid="shade-off"[\s\S]{0,120}request\.current \+= 1/);
    expect(card).toMatch(/data-testid="shade-sample"[\s\S]{0,120}request\.current \+= 1/);
    expect(card).toMatch(/data-testid="shade-remove-photo"[\s\S]{0,160}request\.current \+= 1/);
  });

  it("accepts .svg filenames in LithophanePhotoCard when file.type is empty", () => {
    const card = fs.readFileSync(path.join(ROOT, "apps/web/src/components/workplane/LithophanePhotoCard.tsx"), "utf8");
    const match = card.match(/const isPicture = \(file: File\) => .*?\/(\\\.\([^)]+\))\$\/i/);
    expect(match?.[1]).toContain("svg");
  });
});
