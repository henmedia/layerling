import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { analyseCatalogue, statusOfAll } from "../../scripts/i18n-status.mjs";

const root = path.resolve(__dirname, "../..");

describe("audit gp2-02: i18n-status placeholder validation and single-language CLI", () => {
  it("flags translated, spaced, or hyphenated brace placeholders even when English has none", () => {
    const english = {
      "plain.label": "Delete items",
      "named.label": "Hello {name}",
      "toString": "Prototype collision {x}",
    };

    const bad = analyseCatalogue(english, {
      "plain.label": "Удалить {количество}",
      "named.label": "Hallo { name }",
    });
    expect(bad.mismatched).toEqual(["plain.label", "named.label"]);
    // Missing "toString" must be reported even though Object.prototype.toString exists.
    expect(bad.missing).toEqual(["toString"]);
  });

  it("loads only the requested language in statusOfAll(onlyLanguage) and reports unknown languages with exit code 2", async () => {
    const single = await statusOfAll("de");
    expect(single.rows).toHaveLength(1);
    expect(single.rows[0]?.language).toBe("de");
    expect(single.rows[0]?.problems).toEqual([]);

    const bad = spawnSync(
      process.execPath,
      ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", path.join(root, "scripts/i18n-status.mjs"), "nope"],
      { encoding: "utf8" },
    );
    expect(bad.status).toBe(2);
    expect(bad.stderr).toContain('No language "nope".');
  });
});
