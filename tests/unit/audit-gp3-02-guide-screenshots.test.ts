import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { scenes } from "../../scripts/guide-scenes.mjs";

const REPO_ROOT = resolve(__dirname, "../..");

describe("audit gp3-02: guide-scenes theme restoration and guide-screenshots cleanup", () => {
  it("restores light theme in editor-dark and editor-silver even when the scene fails", async () => {
    for (const [sceneName, expectedTheme] of [
      ["editor-dark", "dark"],
      ["editor-silver", "silver"],
    ] as const) {
      const evals: string[] = [];
      let gotoCalls = 0;
      const ctx = {
        t: (k: string) => k,
        async evaluate(expr: string) {
          evals.push(expr);
          return true;
        },
        async goto() {
          gotoCalls += 1;
          // editor-dark calls goto once before setting dark theme, then once after; editor-silver calls goto after setting silver theme.
          if ((sceneName === "editor-dark" && gotoCalls === 2) || sceneName === "editor-silver") {
            throw new Error("simulated shot failure");
          }
        },
        async clearScene() {},
        async mcp() {
          return { object: { id: "s1" }, id: "s1" };
        },
        async wait() {},
        async shot() {},
      };

      await expect(scenes[sceneName](ctx)).rejects.toThrow("simulated shot failure");
      expect(evals[0]).toContain(`"layerling.theme", "${expectedTheme}"`);
      expect(evals.at(-1)).toContain(`"layerling.theme", "light"`);
    }
  });

  it("closes the headless Edge session in a finally block in guide-screenshots.mjs", () => {
    const source = readFileSync(resolve(REPO_ROOT, "scripts/guide-screenshots.mjs"), "utf8");
    expect(source).toMatch(/try\s*\{[\s\S]*?Page\.navigate[\s\S]*?\}\s*finally\s*\{\s*close\(\);\s*\}/);
  });
});
