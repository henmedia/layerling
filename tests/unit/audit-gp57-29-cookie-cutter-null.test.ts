import { describe, expect, it } from "vitest";
import { normalizeCookieCutterOptions } from "@/lib/cookieCutter";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { runMcpAction } from "./helpers/mcpActionHarness";

describe("audit gp57-29: cookie_cutter treats null optional fields as omitted", () => {
  const body = { id: "a", kind: "box" };
  const scope = {
    currentShapes: () => [body, { id: "made" }],
    mcpObjectIds: (ids: unknown) => [ids].flat(),
    mcpShapeSummary: (shape: unknown) => shape,
    normalizeCookieCutterOptions,
    makeCookieCutter: async () => ({ ok: true, id: "made", ids: ["made"] }),
  };

  it("drops null fields for cookie_cutter in mcpShapeParams", () => {
    expect(mcpShapeParams("cookie_cutter", { ids: ["a"], stampPattern: null, wall: null, stamp: null })).toEqual({ ids: ["a"] });
  });

  it("succeeds when stampPattern and other optional fields are null", async () => {
    const res = await runMcpAction("cookie_cutter", {
      ids: ["a"],
      wall: null,
      stamp: null,
      stampPattern: null,
      stampHandle: null,
    }, scope);
    expect(res).toEqual({ object: { id: "made" } });
  });

  it("still refuses invalid non-null stampPattern values", async () => {
    await expect(runMcpAction("cookie_cutter", { ids: ["a"], stampPattern: "dots" }, scope))
      .rejects.toThrow('stampPattern must be "lines" or "filled"');
  });
});
