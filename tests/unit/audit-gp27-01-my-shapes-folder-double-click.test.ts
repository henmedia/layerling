// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MyShapesSection, type CustomShapeEntry, type CustomShapeFolder } from "@/components/workplane/MyShapesSection";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

const FOLDER: CustomShapeFolder = { id: "f1", name: "Brackets", location: "browser", parentId: null };
const SHAPE: CustomShapeEntry = { id: "s1", name: "Corner", thumbnail: "", location: "browser", folderId: "f1" };

function mountSection() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  act(() => root.render(createElement(MyShapesSection, {
    shapes: [SHAPE],
    folders: [FOLDER],
    serverAvailable: false,
    canSave: false,
    defaultName: "Bracket",
    onInsert: () => {},
    onSave: async () => true,
    onRename: () => {},
    onDelete: () => {},
    onMoveToServer: () => {},
    onMoveToFolder: () => {},
    onCreateFolder: async () => "f2",
    onRenameFolder: async () => null,
    onDeleteFolder: () => {},
    onBackup: () => {},
    onLoad: () => {},
    onShown: () => {},
    onDragDone: () => {},
  })));
  return host;
}

function clickWithDetail(button: HTMLButtonElement, detail: number) {
  act(() => {
    button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail }));
  });
}

describe("Audit gp27-01: My Shapes folder toggle counts a double click once", () => {
  it("keeps a folder open after a double click (detail 1 then 2) and ignores triple click (detail 3)", () => {
    const host = mountSection();
    const toggle = host.querySelector<HTMLButtonElement>(".my-shapes-folder-toggle")!;
    expect(toggle).not.toBeNull();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    clickWithDetail(toggle, 1);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(host.querySelector(".my-shapes-folder-body")).not.toBeNull();

    clickWithDetail(toggle, 2);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(host.querySelector(".my-shapes-folder-body")).not.toBeNull();

    clickWithDetail(toggle, 3);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
  });

  it("keeps a folder closed after a double click on an already open folder", () => {
    const host = mountSection();
    const toggle = host.querySelector<HTMLButtonElement>(".my-shapes-folder-toggle")!;
    clickWithDetail(toggle, 1);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");

    clickWithDetail(toggle, 1);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    clickWithDetail(toggle, 2);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(host.querySelector(".my-shapes-folder-body")).toBeNull();
  });

  it("still toggles on separate single clicks (detail 1) and keyboard/programmatic clicks (detail 0)", () => {
    const host = mountSection();
    const toggle = host.querySelector<HTMLButtonElement>(".my-shapes-folder-toggle")!;

    clickWithDetail(toggle, 1);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    clickWithDetail(toggle, 1);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    clickWithDetail(toggle, 0);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    clickWithDetail(toggle, 0);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });
});
