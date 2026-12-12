import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MESSAGES_EN as en } from "../../apps/web/src/lib/messages.en";
import { MESSAGES_DE as de } from "../../apps/web/src/lib/messages.de";

// Discussion #2653: the Split tool shows the parts to cut see-through on a switch (key T), for the view
// only: making a part transparent in the project would change the scene and cancel the open split.
const root = path.resolve(__dirname, "../..");
const editor = readFileSync(path.join(root, "apps/web/src/components/LayerlingEditor.tsx"), "utf8").replace(/\r\n/g, "\n");
const panel = readFileSync(path.join(root, "apps/web/src/components/workplane/SplitPanel.tsx"), "utf8");

describe("split tool: see-through view (#2653)", () => {
  it("is a view state that the viewport applies to the targets and that resets when the tool closes", () => {
    expect(editor).toContain("const [splitSeeThrough, setSplitSeeThrough] = useState(false);");
    expect(editor).toMatch(/if \(splitSeeThrough && splitTargetKey\) \{[^]*?transparent: true/);
    expect(editor).toMatch(/if \(!splitSessionOpen\) \{[^]*?setSplitSeeThrough\(false\);/);
  });

  it("the key T toggles it inside the split session without touching the project", () => {
    const block = editor.slice(editor.indexOf('// T: the parts to cut see-through'));
    const keyBranch = block.slice(0, block.indexOf("splitArrowDirection"));
    expect(keyBranch).toContain('key === "t"');
    expect(keyBranch).toContain("setSplitSeeThrough((current) => !current)");
    expect(keyBranch).not.toContain("commitShapes");
  });

  it("the panel has the tick, with texts", () => {
    expect(panel).toContain('t("split.seeThrough")');
    expect(en["split.seeThrough"]).toBeTruthy();
    expect(de["split.seeThroughHint"]).toBeTruthy();
  });
});

describe("split tool: see-through keys and tick layout (#2653, Antigravity round 1)", () => {
  it("T also works while a tick or slider of the Split window has the focus, and ignores key repeat", () => {
    expect(editor).toMatch(/splitSession && !splitSession\.busy && isNonTextControl\(event\.target\) && key === "t"[^\n]*!event\.repeat/);
    expect(editor).toMatch(/key === "t" && !shortcut && !event\.altKey && !event\.shiftKey && !event\.repeat && !splitSession\.busy/);
  });

  it("the tick and its label sit in a row", () => {
    const css = readFileSync(path.join(root, "apps/web/src/app/globals.css"), "utf8");
    expect(css).toMatch(/\.split-see-through \{\s*display: inline-flex;\s*align-items: center;\s*gap: 8px;/);
  });
});
