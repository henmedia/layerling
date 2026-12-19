import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "../..");

describe("audit gp15-17: editor tool catch notices route through localizedError", () => {
  const source = readFileSync(resolve(ROOT, "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

  it("does not pass raw String(error) to setNotice in thread insert and magnet pocket handlers", () => {
    expect(source).not.toContain("setNotice(String(error), true)");
  });

  it("routes makeExactShape and takeExactOffer catch notices through localizedError", () => {
    expect(source).not.toContain('setNotice(error instanceof Error && error.message ? error.message : t("makeExact.failed"))');
    expect(source).not.toContain('setNotice(error instanceof Error && error.message ? error.message : t("makeExact.failed"), true)');
    expect(source).toContain('setNotice(error instanceof Error && error.message ? localizedError(error.message) : t("makeExact.failed"))');
    expect(source).toContain('setNotice(error instanceof Error && error.message ? localizedError(error.message) : t("makeExact.failed"), true)');
  });
});
