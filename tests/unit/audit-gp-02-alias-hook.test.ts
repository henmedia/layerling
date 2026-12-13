import { describe, expect, it } from "vitest";
import { resolve as resolveAlias } from "../../scripts/web-src-alias-hooks.mjs";

describe("audit gp-02: web-src-alias-hooks directory handling", () => {
  it("does not resolve a directory path as a file when a directory matches the bare specifier", async () => {
    const seen: string[] = [];
    const nextResolve = async (specifier: string) => {
      seen.push(specifier);
      return { url: specifier, shortCircuit: true };
    };
    // "@/lib" is a directory (apps/web/src/lib) with no index.ts: it must NOT resolve to file:///.../apps/web/src/lib
    await resolveAlias("@/lib", {}, nextResolve);
    expect(seen).toEqual(["@/lib"]);

    // "@/lib/languages" resolves to the .ts file
    seen.length = 0;
    await resolveAlias("@/lib/languages", {}, nextResolve);
    expect(seen[0]).toMatch(/apps\/web\/src\/lib\/languages\.ts$/);
  });
});
