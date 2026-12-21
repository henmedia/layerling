// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { didFolderViewChange, isFolderDoubleClickExemptTarget } from "@/lib/folderDoubleClick";

describe("audit gp26-06: dashboard folder double-click guard scope (#2915)", () => {
  it("arms only on an actual folder switch or leaving search, not on initial mount or starting a search", () => {
    const root = { openFolderId: null, sharedPath: "", searching: false };
    // Unchanged state (initial mount): must not arm.
    expect(didFolderViewChange(root, root)).toBe(false);
    // Starting to type in search box: must not arm.
    expect(didFolderViewChange(root, { ...root, searching: true })).toBe(false);
    // Actual folder switches: must arm.
    expect(didFolderViewChange(root, { ...root, openFolderId: "f1" })).toBe(true);
    expect(didFolderViewChange({ ...root, openFolderId: "f1" }, root)).toBe(true);
    expect(didFolderViewChange(root, { ...root, sharedPath: "Team" })).toBe(true);
    // Leaving search (e.g. clicking a folder in search results): must arm.
    expect(didFolderViewChange({ ...root, searching: true }, root)).toBe(true);
  });

  it("exempts inputs, dialogs and the top bar while still guarding design and folder cards", () => {
    document.body.innerHTML = `
      <main class="dashboard-shell">
        <header class="dashboard-topbar">
          <div class="dashboard-search"><input id="search" /><button id="clear" type="button">x</button></div>
          <button id="theme" type="button">Theme</button>
        </header>
        <div class="project-grid">
          <article class="project-card">
            <button id="card" class="project-card-open" type="button"><span id="card-title">Box</span></button>
          </article>
        </div>
        <div role="dialog" aria-modal="true">
          <input id="rename-input" />
          <textarea id="desc-area"></textarea>
          <button id="dialog-btn" type="button">Save</button>
        </div>
        <select id="sort-select"><option>Recent</option></select>
      </main>
    `;

    expect(isFolderDoubleClickExemptTarget(document.getElementById("search"))).toBe(true);
    expect(isFolderDoubleClickExemptTarget(document.getElementById("clear"))).toBe(true);
    expect(isFolderDoubleClickExemptTarget(document.getElementById("theme"))).toBe(true);
    expect(isFolderDoubleClickExemptTarget(document.getElementById("rename-input"))).toBe(true);
    expect(isFolderDoubleClickExemptTarget(document.getElementById("desc-area"))).toBe(true);
    expect(isFolderDoubleClickExemptTarget(document.getElementById("dialog-btn"))).toBe(true);
    expect(isFolderDoubleClickExemptTarget(document.getElementById("sort-select"))).toBe(true);
    // Cards inside the grid must NOT be exempt (the original #2915 protection still holds).
    expect(isFolderDoubleClickExemptTarget(document.getElementById("card"))).toBe(false);
    expect(isFolderDoubleClickExemptTarget(document.getElementById("card-title"))).toBe(false);
    expect(isFolderDoubleClickExemptTarget(null)).toBe(false);
  });

  it("wires both guards into Dashboard in page.tsx", () => {
    const page = readFileSync("apps/web/src/app/page.tsx", "utf8");
    const effectAnchor = page.indexOf("folderChangedAtRef = useRef");
    expect(effectAnchor).toBeGreaterThan(-1);
    const effectWindow = page.slice(effectAnchor, effectAnchor + 700);
    expect(effectWindow).toContain("didFolderViewChange(");

    const captureAnchor = page.indexOf('className="dashboard-shell"');
    expect(captureAnchor).toBeGreaterThan(-1);
    const captureWindow = page.slice(captureAnchor, captureAnchor + 400);
    expect(captureWindow).toContain("isFolderDoubleClickExemptTarget(event.target)");
    expect(captureWindow).toContain("isFolderDoubleClickTail(event.detail, performance.now(), folderChangedAtRef.current)");
  });
});
