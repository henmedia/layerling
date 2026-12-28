import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");

/**
 * Hollow outward with the original kept (Discussion #3125), on a box grouped with its lid's parts: the box and its lid
 * stay as they are, so no lid is made again, and that is no reason to refuse. Apply, leaving the tool and hollow_object.
 */
describe("gp41: keeping the original of a box grouped with its lid", () => {
  it("asks for a lid made again only where the box itself was hollowed", () => {
    const guards = source.match(/if \((?:lidGroup|body !== target)[^\n]*!(?:next|lids)\.remade[^\n]*\) \{/g) ?? [];
    const hollowing = guards.filter((guard) => guard.includes("keepsOriginal"));
    expect(hollowing).toHaveLength(3);
    for (const guard of hollowing) expect(guard).toMatch(/^if \((?:lidGroup|body !== target) && !keepsOriginal && /);
  });
});
