import { describe, expect, it } from "vitest";
import { runMcpAction } from "./helpers/mcpActionHarness";

describe("audit gp57-16: layer_text and layer_icon input validation", () => {
  it("validates layer_text switches and text/font/names types", async () => {
    const target = { id: "t1", kind: "text", name: "Text" };
    let seenPatch: Record<string, unknown> = {};
    const scope = {
      currentShapes: () => [target],
      bodyLocked: () => false,
      offersTextLayers: () => true,
      textLayerStack: () => ({ source: { text: "Hi", textCurved: false }, layers: [], ids: [], keyring: null, keyring2: null, flush: null, back: null }),
      mcpTextFont: () => null,
      limitedText: (s: string) => s,
      nameTagSource: (_src: unknown, patch: Record<string, unknown>) => {
        seenPatch = patch;
        throw new Error("stop after source");
      },
    };

    await expect(runMcpAction("layer_text", { id: "t1", vertical: "yes" }, scope)).rejects.toThrow("vertical must be true or false");
    await expect(runMcpAction("layer_text", { id: "t1", twoLines: 1 }, scope)).rejects.toThrow("twoLines must be true or false");
    await expect(runMcpAction("layer_text", { id: "t1", plate: "nope" }, scope)).rejects.toThrow("plate must be true or false");
    await expect(runMcpAction("layer_text", { id: "t1", text: 123 }, scope)).rejects.toThrow("text must be a string");
    await expect(runMcpAction("layer_text", { id: "t1", font: 123 }, scope)).rejects.toThrow("font must be a string");
    await expect(runMcpAction("layer_text", { id: "t1", names: "Alice" }, scope)).rejects.toThrow("names must be a list of names");

    await expect(runMcpAction("layer_text", { id: "t1", vertical: "true", twoLines: "false", plate: "" }, scope)).rejects.toThrow("stop after source");
    expect(seenPatch).toEqual({ vertical: true, twoLines: false });
  });

  it("refuses both svg and id together and wrong types in layer_icon", async () => {
    const scope = {};
    await expect(runMcpAction("layer_icon", { svg: "<svg/>", id: "s1" }, scope)).rejects.toThrow("Pass svg or id, not both");
    await expect(runMcpAction("layer_icon", { svg: 123, id: "s1" }, scope)).rejects.toThrow("svg must be the text of an SVG file");
    await expect(runMcpAction("layer_icon", { svg: "<svg/>", id: 123 }, scope)).rejects.toThrow("id must be the id");
    await expect(runMcpAction("layer_icon", { svg: "<svg/>", name: 42 }, scope)).rejects.toThrow("name must be a text");
  });
});
