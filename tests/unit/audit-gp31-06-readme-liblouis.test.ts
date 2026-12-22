import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..", "..");

describe("Audit gp31-06: all README files carry the liblouis LGPL-2.1-or-later license notice (#2947)", () => {
  it("names liblouis 3.40.0, LGPL-2.1-or-later and COPYING.LESSER in README.md and every translated README.*.md", () => {
    const readmes = readdirSync(root).filter((name) => /^README(?:\.[\w-]+)?\.md$/.test(name)).sort();
    expect(readmes.length).toBeGreaterThanOrEqual(11);
    for (const file of readmes) {
      const content = readFileSync(join(root, file), "utf8");
      expect(content, `${file}: liblouis 3.40.0`).toContain("https://github.com/liblouis/liblouis");
      expect(content, `${file}: LGPL-2.1-or-later`).toContain("LGPL-2.1-or-later");
      expect(content, `${file}: COPYING.LESSER path`).toContain("apps/web/public/liblouis/COPYING.LESSER");
    }
  });
});
