// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useStartPageFileDrop } from "@/lib/useStartPageFileDrop";

/* Files dragged onto the start page (Discussion #2971). */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
  document.body.innerHTML = "";
});

function mount(enabled: boolean) {
  const onFiles = vi.fn();
  let over = false;
  function Probe() {
    over = useStartPageFileDrop(enabled, onFiles);
    return null;
  }
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(createElement(Probe)));
  cleanup = () => act(() => root.unmount());
  return { onFiles, over: () => over };
}

function fire(type: string, types: string[], files: File[] = []) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, "dataTransfer", { value: { types, files, items: [], dropEffect: "none" } });
  act(() => void window.dispatchEvent(event));
  return event;
}

const stl = () => new File(["solid"], "part.stl");

describe("files dropped on the start page", () => {
  it("are taken, with a sign while they are held over it", async () => {
    const page = mount(true);
    expect(fire("dragover", ["Files"]).defaultPrevented).toBe(true);
    expect(page.over()).toBe(true);
    const file = stl();
    expect(fire("drop", ["Files"], [file]).defaultPrevented).toBe(true);
    await act(async () => {});
    expect(page.onFiles).toHaveBeenCalledWith([file], undefined);
    expect(page.over()).toBe(false);
  });

  it("leaves a drag of the page's own alone, a picture included", async () => {
    const page = mount(true);
    fire("dragstart", ["Files"]);
    expect(fire("dragover", ["Files"]).defaultPrevented).toBe(false);
    fire("drop", ["Files"], [stl()]);
    await act(async () => {});
    expect(page.onFiles).not.toHaveBeenCalled();
  });

  it("takes nothing while a dialog is open, and still keeps the browser from opening the file", async () => {
    const page = mount(true);
    document.body.insertAdjacentHTML("beforeend", '<div role="dialog" aria-modal="true"></div>');
    expect(fire("dragover", ["Files"]).defaultPrevented).toBe(true);
    expect(page.over()).toBe(false);
    expect(fire("drop", ["Files"], [stl()]).defaultPrevented).toBe(true);
    await act(async () => {});
    expect(page.onFiles).not.toHaveBeenCalled();
  });

  it("leaves a drop zone further in alone", async () => {
    const page = mount(true);
    document.body.insertAdjacentHTML("beforeend", '<div role="dialog" aria-modal="true"><div id="zone"></div></div>');
    const zone = document.getElementById("zone")!;
    for (const type of ["dragover", "drop"]) {
      zone.addEventListener(type, (event) => {
        event.preventDefault();
        (event as DragEvent).dataTransfer!.dropEffect = "copy";
      });
      const event = new Event(type, { bubbles: true, cancelable: true });
      const dataTransfer = { types: ["Files"], files: [stl()], items: [], dropEffect: "none" };
      Object.defineProperty(event, "dataTransfer", { value: dataTransfer });
      act(() => void zone.dispatchEvent(event));
      expect(dataTransfer.dropEffect).toBe("copy");
    }
    await act(async () => {});
    expect(page.onFiles).not.toHaveBeenCalled();
    expect(page.over()).toBe(false);
  });

  it("hands over the handle of a dropped design, and does without it where the browser refuses", async () => {
    const picker = window as unknown as { showSaveFilePicker?: unknown; showOpenFilePicker?: unknown };
    picker.showSaveFilePicker = picker.showOpenFilePicker = () => {};
    const page = mount(true);
    const file = new File(["x"], "house.lyl");
    const handle = { kind: "file", name: "house.lyl" };
    for (const asked of [() => Promise.resolve(handle), () => Promise.reject(new Error("no"))]) {
      const event = new Event("drop", { bubbles: true, cancelable: true });
      Object.defineProperty(event, "dataTransfer", { value: { types: ["Files"], files: [file], items: [{ kind: "string" }, { kind: "file", getAsFileSystemHandle: asked }] } });
      act(() => void window.dispatchEvent(event));
      await act(async () => {});
    }
    expect(page.onFiles.mock.calls.map((call) => call[1])).toEqual([handle, undefined]);
    delete picker.showSaveFilePicker;
    delete picker.showOpenFilePicker;
  });

  it("keeps the sign from one element to the next and takes it down when the window is left", () => {
    vi.useFakeTimers();
    const page = mount(true);
    fire("dragover", ["Files"]);
    fire("dragleave", ["Files"]);
    fire("dragover", ["Files"]);
    act(() => void vi.advanceTimersByTime(500));
    expect(page.over()).toBe(true);
    fire("dragleave", ["Files"]);
    act(() => void vi.advanceTimersByTime(500));
    expect(page.over()).toBe(false);
    vi.useRealTimers();
  });

  it("forgets a drag of its own that never ended once the window loses the focus", () => {
    mount(true);
    fire("dragstart", ["Files"]);
    act(() => void window.dispatchEvent(new Event("blur")));
    expect(fire("dragover", ["Files"]).defaultPrevented).toBe(true);
  });

  it("does nothing while the editor is open", () => {
    mount(false);
    expect(fire("dragover", ["Files"]).defaultPrevented).toBe(false);
  });
});
