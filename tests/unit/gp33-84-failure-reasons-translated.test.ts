// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildGroupedShapeFromSelection, buildIntersectionShapeFromSelection } from "@/lib/editorBooleans";
import { getLanguage, setLanguage, t } from "@/lib/i18n";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { localizedError } from "@/lib/userErrors";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";

// No kernel can do it: neither Manifold nor the fallback.
vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => { throw new Error("no kernel"); },
}));
vi.mock("three-bvh-csg", async (original) => ({
  ...(await original<typeof import("three-bvh-csg")>()),
  Evaluator: class { evaluate() { throw new Error("no fallback"); } },
}));

const asset = toolbarShapeAssets.find((entry) => entry.kind === "cylinder")!;
const body = (id: string, x = 0) => canonicalizeShape({ ...makeShapeFromAsset(asset, { x, z: 0, elevation: 0 }), id });

describe("gp33-84: why a cut, a group or an intersection failed is said in the reader's language", () => {
  afterEach(async () => { await setLanguage("en"); });

  it.each(["en", "de", "fr", "ja", "uk", "ar"] as const)("gp33-84 in %s", async (language) => {
    await setLanguage(language);
    expect(getLanguage()).toBe(language);
    const cut = await buildGroupedShapeFromSelection([body("a"), withHoleMode(body("b", 5), true)], 200_000);
    expect(cut.group).toBeNull();
    expect(cut.failureNotice).toBe(t("status.cutNotClean", { tool: t("printCheck.title") }));
    const group = await buildGroupedShapeFromSelection([], 200_000);
    expect(group.failureNotice).toBe(t("status.groupFailed"));
    const common = await buildIntersectionShapeFromSelection([body("a"), body("b", 5), body("c", 2)], 200_000);
    expect(common).toMatchObject({ group: null, empty: false, failureNotice: t("status.intersectionFailed") });
    // Shown as it is, without the sentence that goes round an English text.
    for (const { failureNotice } of [cut, group, common]) expect(localizedError(failureNotice)).toBe(failureNotice);
  });
});
