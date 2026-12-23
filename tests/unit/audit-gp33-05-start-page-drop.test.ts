// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useStartPageFileDrop } from "@/lib/useStartPageFileDrop";

/* Files dropped on the start page (Discussion #2971): on a folder card or a tab, and with a window left open in the editor behind it. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
  document.body.innerHTML = "";
});

/** The start page with a zone of its own further in, which prevents the drags it takes, as the folder cards and the font window do. */
function mount(takesOwn: () => boolean = () => false) {
  const onFiles = vi.fn();
  const moved = vi.fn();
  let over = false;
  function Page() {
    over = useStartPageFileDrop(true, onFiles);
    return createElement("div", {
      id: "folder",
      onDragOver: (event: { preventDefault: () => void }) => {
        if (takesOwn()) event.preventDefault();
      },
      onDrop: (event: { preventDefault: () => void }) => {
        if (!takesOwn()) return;
        event.preventDefault();
        moved();
      },
    }, createElement("span", { id: "name" }));
  }
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(createElement(Page)));
  cleanup = () => act(() => root.unmount());
  return { onFiles, moved, over: () => over, folder: document.getElementById("folder")! };
}

function fire(target: EventTarget, type: string, files: File[] = [], types = ["Files"]) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, "dataTransfer", { value: { types, files, items: [], dropEffect: "none" } });
  act(() => void target.dispatchEvent(event));
  return event;
}

const stl = () => new File(["solid"], "part.stl");

describe("files dropped on the start page (audit gp33-05)", () => {
  it("are opened when the pointer is over a folder card or a tab", async () => {
    const page = mount();
    fire(page.folder, "dragover");
    expect(page.over()).toBe(true);
    const file = stl();
    expect(fire(page.folder, "drop", [file]).defaultPrevented).toBe(true);
    await act(async () => {});
    expect(page.onFiles).toHaveBeenCalledWith([file], undefined);
    expect(page.over()).toBe(false);
  });

  it("are left to a zone that takes the drag, also when the pointer enters a part of it before the drop, and opened beside it right after", async () => {
    let takes = false;
    const page = mount(() => takes);
    fire(page.folder, "dragover");
    takes = true;
    fire(page.folder, "dragover");
    fire(document.getElementById("name")!, "dragenter");
    fire(document.getElementById("name")!, "drop", [stl()]);
    await act(async () => {});
    expect(page.moved).toHaveBeenCalledTimes(1);
    expect(page.onFiles).not.toHaveBeenCalled();
    expect(page.over()).toBe(false);
    fire(page.folder, "dragover");
    fire(window, "drop", [stl()]);
    await act(async () => {});
    expect(page.onFiles).toHaveBeenCalledTimes(1);
  });

  it("are opened with a window left open in the editor hidden behind, not with a dialog of the start page or the editor in front", async () => {
    const page = mount();
    document.body.insertAdjacentHTML("beforeend", '<div class="editor-stage" aria-hidden="true"><div role="dialog" aria-modal="true" id="settings"></div></div>');
    fire(window, "dragover");
    expect(page.over()).toBe(true);
    fire(window, "drop", [stl()]);
    await act(async () => {});
    expect(page.onFiles).toHaveBeenCalledTimes(1);

    document.body.insertAdjacentHTML("beforeend", '<div role="dialog" aria-modal="true" id="question"></div>');
    fire(window, "dragover");
    expect(page.over()).toBe(false);
    fire(window, "drop", [stl()]);
    await act(async () => {});
    expect(page.onFiles).toHaveBeenCalledTimes(1);

    document.getElementById("question")!.remove();
    document.querySelector(".editor-stage")!.classList.add("active");
    fire(window, "drop", [stl()]);
    await act(async () => {});
    expect(page.onFiles).toHaveBeenCalledTimes(1);
  });
});
