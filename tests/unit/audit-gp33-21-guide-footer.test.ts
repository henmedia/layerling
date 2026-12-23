import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/*
 * The Quick Guide's footer was cut off at the bottom once its text was longer than the window (cross-read of gp33-05, no. 3):
 * the card is the shortcut list's, whose first row is the search box and takes what it needs.
 */

const src = resolve("apps/web/src");
const css = readdirSync(resolve(src, "app")).filter((file) => file.endsWith(".css")).map((file) => readFileSync(resolve(src, "app", file), "utf8")).join("\n");

describe("The windows that borrow the shortcut list's card", () => {
  const windows = readdirSync(resolve(src, "components/workplane")).filter((file) => file.endsWith(".tsx")).flatMap((file) => {
    const source = readFileSync(resolve(src, "components/workplane", file), "utf8");
    const root = source.match(/className="workspace-modal shortcuts-modal ?([\w-]*)"/);
    if (!root) return [];
    const content = source.slice(source.indexOf('className="workspace-modal-content"', root.index));
    return [{ file, own: root[1], bodyFirst: /^className="workspace-modal-content">\s*<div className="workspace-modal-body/.test(content) }];
  });

  it("are the four known ones", () => {
    expect(windows.map(({ file }) => file).sort()).toEqual(["AttachmentViewer.tsx", "GuideModal.tsx", "ShortcutsModal.tsx", "WhatsNewWindow.tsx"]);
  });

  it("give the room to their text where that comes first, so the footer below stays in the window", () => {
    for (const { file, own, bodyFirst } of windows) {
      if (!bodyFirst) continue;
      const rule = css.match(new RegExp(`\\.${own} \\.shortcuts-modal-card \\.workspace-modal-content \\{([^}]*)\\}`))?.[1] ?? "";
      expect(rule.match(/grid-template-rows: (.*);/)?.[1], file).toBe("minmax(0, 1fr) auto");
    }
  });
});
