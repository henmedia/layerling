// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { ObjectListPanel, type ObjectListPanelProps } from "@/components/workplane/ObjectListPanel";
import { afterListFolder, arrangeInList, freeListFolderName, inListOrder, keepListFolders, listEntries, renamedListFolder, replaceInFolders, withListFolder } from "@/lib/listFolders";
import { placeCustomShape } from "@/lib/customShapePackage";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { sameShapeApartFromPlacement } from "@/lib/editorMeshCore";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const box = (id: string, folder?: string, parts?: WorkplaneShape[]): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#ff0000", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0,
  ...(folder ? { listFolder: folder } : {}),
  ...(parts ? { groupedShapes: parts } : {}),
});
const ids = (shapes: readonly WorkplaneShape[]) => shapes.map((shape) => shape.id);

describe("folders of the object list (Discussion #2311)", () => {
  it("puts a folder where its first object stands, with all of its objects", () => {
    const shapes = [box("a"), box("b", "F"), box("c"), box("d", "F")];
    expect(listEntries(shapes).map((entry) => (entry.folder === undefined ? entry.shape.id : `${entry.folder}:${ids(entry.shapes)}`))).toEqual(["a", "F:b,d", "c"]);
    expect(ids(inListOrder(shapes))).toEqual(["a", "b", "d", "c"]);
  });

  it("files a group with its parts, and takes the name off all of them again", () => {
    const group = box("g", undefined, [box("p"), box("q", undefined, [box("r")])]);
    const filed = withListFolder(group, "F");
    expect(filed.groupedShapes?.[1].groupedShapes?.[0].listFolder).toBe("F");
    const loose = withListFolder(filed, undefined);
    expect("listFolder" in loose).toBe(false);
    expect("listFolder" in loose.groupedShapes![1].groupedShapes![0]).toBe(false);
    expect(withListFolder(group, undefined)).toBe(group);
  });

  it("keeps a body that takes the place of others in their folder", () => {
    const before = [box("a", "F"), box("hole"), box("c", "G")];
    // Grouped with an object in no folder: the folder of the other one.
    expect(keepListFolders(before, [box("c", "G"), box("g")])[1].listFolder).toBe("F");
    // From two folders: neither.
    expect(keepListFolders(before, [box("hole"), box("g")])[1].listFolder).toBeUndefined();
    // Nothing went: a new shape lands in no folder.
    expect(keepListFolders(before, [...before, box("new")])[3].listFolder).toBeUndefined();
    // Filed anew: the parts go along.
    const group = withListFolder(box("g", undefined, [box("p")]), "F");
    expect(keepListFolders([group], [{ ...group, listFolder: "G" }])[0].groupedShapes?.[0].listFolder).toBe("G");
  });

  it("moves shapes into a folder, out of it and around", () => {
    const shapes = [box("a"), box("b", "F"), box("c", "F"), box("d")];
    const into = arrangeInList(shapes, ["d"], afterListFolder(shapes, "F", ["d"]), "F");
    expect(ids(into)).toEqual(["a", "b", "c", "d"]);
    expect(into[3].listFolder).toBe("F");
    // Dragged above its own folder's row: out of it, in front of the rest.
    const out = arrangeInList(shapes, ["b"], "b", undefined);
    expect(ids(out)).toEqual(["a", "b", "c", "d"]);
    expect(out[1].listFolder).toBeUndefined();
    expect(ids(arrangeInList(shapes, ["b", "c"], null, "F"))).toEqual(["a", "d", "b", "c"]);
    expect(arrangeInList(shapes, ["b"], "c", "F")).toBe(shapes);
    expect(freeListFolderName([box("x", "Folder 1")], (number) => `Folder ${number}`)).toBe("Folder 2");
  });
});

let host: HTMLDivElement | null = null;
let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  host = null;
  root = null;
});

function render(shapes: WorkplaneShape[]) {
  const calls: unknown[][] = [];
  const log = (name: string) => (...args: unknown[]) => { calls.push([name, ...args]); };
  const folders: NonNullable<ObjectListPanelProps["folders"]> = {
    onCreate: log("create"), onArrange: log("arrange"), onRename: log("rename"), onRemove: log("remove"), onToggleHidden: log("hidden"), onToggleLock: log("lock"),
  };
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(createElement(ObjectListPanel, {
      shapes, selectedIds: [], onSelectShape: log("select"), onToggleLock: log("lockOne"), onToggleHidden: log("hiddenOne"), onMoveShape: log("move"), folders, onClose: () => {},
    }));
  });
  return { list: host, calls };
}

const click = (target: Element) => act(() => { target.dispatchEvent(new MouseEvent("click", { bubbles: true })); });

describe("a folder's row in the object list", () => {
  it("selects all it holds, and an object in it only itself", () => {
    const { list, calls } = render([box("a"), box("b", "F"), box("c", "F")]);
    const folder = list.querySelector('li[data-folder="F"]')!;
    click(folder.querySelector(":scope > .outliner-row-main")!);
    click(folder.querySelector('li[data-shape-id="b"] > .outliner-row-main')!);
    expect(calls).toEqual([["select", ["b", "c"], "replace"], ["select", "b", "replace"]]);
  });

  it("selects only what a search lists of it", () => {
    const { list, calls } = render([box("zeta", "F"), box("c", "F"), box("d"), box("e"), box("f")]);
    const search = list.querySelector<HTMLInputElement>(".outliner-search-input")!;
    act(() => {
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(search), "value")!.set!.call(search, "zeta");
      search.dispatchEvent(new Event("input", { bubbles: true }));
    });
    click(list.querySelector('li[data-folder="F"] > .outliner-row-main')!);
    expect(calls).toEqual([["select", ["zeta"], "replace"]]);
  });

  it("has its own eye, padlock and remove button", () => {
    const { list, calls } = render([box("b", "F")]);
    const line = list.querySelector('li[data-folder="F"] > .outliner-row-main')!;
    const buttons = Array.from(line.querySelectorAll(".outliner-row-actions button"));
    buttons.slice(1).forEach(click);
    expect(calls).toEqual([["remove", "F"], ["lock", "F"], ["hidden", "F"]]);
  });

  it("folds up and hides its objects' rows", () => {
    const { list } = render([box("b", "F")]);
    click(list.querySelector('li[data-folder="F"] .outliner-expand-toggle')!);
    expect(list.querySelector('li[data-shape-id="b"]')).toBeNull();
    window.localStorage.clear();
  });
});

describe("folders and saving", () => {
  it("comes back from a .lyl file, on objects and on the parts of a group", async () => {
    const group = withListFolder(box("g", undefined, [box("p"), box("q")]), "F");
    const shapes = [box("a", "F"), group, box("c")];
    const bytes = await exportLylProject({
      projectId: "p", projectName: "Folders", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = (await importLylProject(bytes)).shapes;
    expect(restored.map((shape) => shape.listFolder)).toEqual(["F", "F", undefined]);
    expect(restored[1].groupedShapes?.map((part) => part.listFolder)).toEqual(["F", "F"]);
  });

  it("leaves the folder behind when a saved shape is put into a design", () => {
    const placed = placeCustomShape({ shapes: [withListFolder(box("g", undefined, [box("p")]), "F")] }, { x: 0, y: 0, z: 0 } as Parameters<typeof placeCustomShape>[1], []);
    expect(placed.shapes[0].listFolder).toBeUndefined();
    expect(placed.shapes[0].groupedShapes?.[0].listFolder).toBeUndefined();
  });

  it("does not build a group's body again for being filed", () => {
    const group = box("g", undefined, [box("p"), box("q", undefined, [box("r")])]);
    expect(sameShapeApartFromPlacement(group, withListFolder(group, "F"))).toBe(true);
    expect(sameShapeApartFromPlacement(group, { ...group, groupedShapes: [box("p"), { ...box("q"), width: 5 }] })).toBe(false);
  });
});

describe("folders where one change makes several bodies (AG review of #2311)", () => {
  it("keeps each piece of a split of several objects with its own source", () => {
    const before = [box("a", "F"), box("b")];
    const after = replaceInFolders(before, new Map([["a", [box("a1"), box("a2")]], ["b", [box("b1")]]]));
    expect(keepListFolders(before, after).map((shape) => shape.listFolder)).toEqual(["F", "F", undefined]);
  });

  it("renames and removes the name a group remembers of its parts", () => {
    const group = box("g", undefined, [box("p", "F"), box("q", "G")]);
    expect(renamedListFolder(group, "F", "H").groupedShapes?.map((part) => part.listFolder)).toEqual(["H", "G"]);
    expect(renamedListFolder(group, "G", undefined).groupedShapes?.map((part) => part.listFolder)).toEqual(["F", undefined]);
    expect(renamedListFolder(group, "X", "Y")).toBe(group);
  });

  it("moves a folder with the arrow keys and leaves it a folder", () => {
    const { list, calls } = render([box("a"), box("b", "F"), box("c", "F")]);
    const handle = list.querySelector('li[data-folder="F"] > .outliner-row-main > .outliner-drag-handle')!;
    act(() => { handle.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); });
    expect(calls).toEqual([["arrange", ["b", "c"], "a", "F"]]);
  });
});

describe("dragging to the end of a folder", () => {
  it("keeps an object in its folder below the middle of the last one, and takes it out further down", () => {
    const { list, calls } = render([box("b", "F"), box("c", "F"), box("d")]);
    const rect = (top: number, height: number) => () => ({ top, bottom: top + height, height, left: 0, right: 100, width: 100, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
    list.querySelector<HTMLElement>(".outliner-list")!.getBoundingClientRect = rect(0, 80);
    const lines = ['li[data-folder="F"]', 'li[data-shape-id="b"]', 'li[data-shape-id="c"]', 'li[data-shape-id="d"]'];
    lines.forEach((selector, index) => { list.querySelector<HTMLElement>(`${selector} > .outliner-row-main`)!.getBoundingClientRect = rect(index * 20, 20); });
    const drag = (clientY: number) => {
      const handle = list.querySelector('li[data-shape-id="b"] > .outliner-row-main > .outliner-drag-handle')!;
      for (const type of ["pointerdown", "pointerup"]) act(() => { handle.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0, clientY })); });
    };
    drag(55);
    drag(65);
    // Let go on the lower half of the last one itself: it stays.
    const own = list.querySelector('li[data-shape-id="c"] > .outliner-row-main > .outliner-drag-handle')!;
    for (const type of ["pointerdown", "pointerup"]) act(() => { own.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0, clientY: 55 })); });
    expect(calls.filter(([name]) => name === "arrange").at(-1)).toEqual(["arrange", ["c"], "c", "F"]);
    calls.pop();
    expect(calls.filter(([name]) => name === "arrange")).toEqual([["arrange", ["b"], "d", "F"], ["arrange", ["b"], "d", undefined]]);
  });
});
