import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FOLDER_DOUBLE_CLICK_MS, isFolderDoubleClickTail } from "@/lib/folderDoubleClick";

describe("a double click on a folder of the start page (#2915)", () => {
  it("drops only the clicks after the first, right after the folder changed", () => {
    expect(isFolderDoubleClickTail(2, 1100, 1000)).toBe(true);
    expect(isFolderDoubleClickTail(3, 1300, 1000)).toBe(true);
    expect(isFolderDoubleClickTail(1, 1100, 1000)).toBe(false);
    expect(isFolderDoubleClickTail(2, 1000 + FOLDER_DOUBLE_CLICK_MS, 1000)).toBe(false);
    expect(isFolderDoubleClickTail(2, 100, Number.NEGATIVE_INFINITY)).toBe(false);
  });

  it("is checked for every click on the start page before the cards see it", () => {
    const page = readFileSync("apps/web/src/app/page.tsx", "utf8");
    expect(page).toContain("isFolderDoubleClickTail(event.detail, performance.now(), folderChangedAtRef.current)");
    expect(page).toMatch(/onClickCapture=/);
    expect(page).toContain("}, [openFolderId, sharedPath, searching]);");
  });
});
