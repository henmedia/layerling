import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { tagSourceForBack } from "@/lib/editorTextTags";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import type { WorkplaneShape } from "@/types/layerling";

const editor = readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
const action = (name: string) => {
  const start = editor.indexOf(`if (command.action === "${name}") {`);
  expect(start).toBeGreaterThan(0);
  return editor.slice(start, editor.indexOf("\n      if (command.action === ", start + 10));
};

describe("null in array_objects and wrap_around_cylinder counts as left out (gp33-10, open)", () => {
  it("drops null in both, and nothing else", () => {
    expect(mcpShapeParams("array_objects", { count: 3, spacing: 20, spacingX: null, spacingY: null, spacingZ: null, gap: null, edgeGap: null, fitTo: null, fitAxis: "x" }))
      .toEqual({ count: 3, spacing: 20, fitAxis: "x" });
    expect(mcpShapeParams("wrap_around_cylinder", { id: "a", ids: null, diameter: 40, inward: null, fullCircle: null, standing: false }))
      .toEqual({ id: "a", diameter: 40, standing: false });
  });

  it("keeps null where it has a meaning, and the same object where there is none", () => {
    const layers = { id: "a", cable: null, back: null };
    expect(mcpShapeParams("layer_text", layers)).toBe(layers);
    const plain = { count: 3, spacing: 20 };
    expect(mcpShapeParams("array_objects", plain)).toBe(plain);
  });
});

describe("Text on the back of a tag that keeps a cable channel (gp33-10, open)", () => {
  const tag = (extra: Partial<WorkplaneShape>) => ({ id: "t", kind: "text", text: "Ada", width: 40, depth: 10, height: 2, textCable: { diameter: 4, grip: 0.4, play: -1 }, ...extra }) as unknown as WorkplaneShape;

  it("lets the kept channel go on upright letters, where it is not cut, and changes nothing else", () => {
    const upright = tag({ textVertical: true });
    const source = tagSourceForBack(upright);
    expect(source.textCable).toBeUndefined();
    expect({ ...source, textCable: upright.textCable }).toEqual(upright);
  });

  it("keeps the channel that is cut, so the two are still refused together", () => {
    const straight = tag({});
    expect(tagSourceForBack(straight)).toBe(straight);
    const none = tag({ textVertical: true, textCable: undefined });
    expect(tagSourceForBack(none)).toBe(none);
  });

  it("is asked for a back text given in the call, after a channel asked for on upright letters was refused", () => {
    const body = action("layer_text");
    const refused = body.indexOf("A cable channel is for a straight line of letters");
    const dropped = body.indexOf("if (backArgument?.back) source = tagSourceForBack(source);");
    const together = body.indexOf("A cable channel and text on the back do not go together");
    expect(refused).toBeGreaterThan(0);
    expect(dropped).toBeGreaterThan(refused);
    expect(together).toBeGreaterThan(dropped);
  });
});

describe("Points, guide lines and notes through the AI bridge (gp33-03, open)", () => {
  // The numbers as read, not as sent: "1e17" as a text counts too.
  it("take the same places as everything else", () => {
    expect(action("add_reference_points")).toContain('mcpCheckRange([["x", x], ["z", z], ["elevation", y]], MCP_MAX_POSITION, true);');
    expect(action("add_guide_lines")).toContain('mcpCheckRange([["x", x], ["z", z], ["x2", x2], ["z2", z2], ["elevation", y]], MCP_MAX_POSITION, true);');
    expect(action("add_guide_lines")).toContain('mcpCheckRange([["offset", offset]], MCP_MAX_POSITION, true);');
    expect(action("add_note")).toContain('mcpCheckRange([["x", spot.x], ["z", spot.z], ["elevation", spot.y]], MCP_MAX_POSITION, true);');
  });
});
