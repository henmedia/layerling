import { describe, expect, it } from "vitest";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { runMcpAction } from "./helpers/mcpActionHarness";

describe("audit gp57-42: layer_text treats blank names as omitted", () => {
  const target = { id: "t1", kind: "text", name: "Text" };
  const scope = {
    currentShapes: () => [target],
    bodyLocked: () => false,
    offersTextLayers: () => true,
    textLayerStack: () => ({ source: { text: "Hi", textCurved: false }, layers: [], ids: [], keyring: null, keyring2: null, flush: null, back: null }),
    mcpTextFont: () => null,
    limitedText: (s: string) => s,
    nameTagSource: () => { throw new Error("reached source"); },
  };

  it("drops empty and whitespace-only names like main did, while refusing non-blank non-arrays", async () => {
    expect(mcpShapeParams("layer_text", { id: "t1", names: "" })).toEqual({ id: "t1" });
    expect(mcpShapeParams("layer_text", { id: "t1", names: "   " })).toEqual({ id: "t1" });

    await expect(runMcpAction("layer_text", { id: "t1", names: "" }, scope)).rejects.toThrow("reached source");
    await expect(runMcpAction("layer_text", { id: "t1", names: "   " }, scope)).rejects.toThrow("reached source");
    await expect(runMcpAction("layer_text", { id: "t1", names: "Alice" }, scope)).rejects.toThrow("names must be a list of names");
    await expect(runMcpAction("layer_text", { id: "t1", names: 123 }, scope)).rejects.toThrow("names must be a list of names");
  });
});
