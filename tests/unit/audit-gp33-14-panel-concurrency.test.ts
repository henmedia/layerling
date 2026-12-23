// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AttachmentsPanel, problemText } from "@/components/workplane/AttachmentsPanel";
import { projectAttachmentFromBytes } from "@/lib/projectAttachments";
import type { ProjectAttachment } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  vi.restoreAllMocks();
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function pauseNextDigest() {
  const realDigest = globalThis.crypto.subtle.digest.bind(globalThis.crypto.subtle);
  const gate = deferred<void>();
  const started = deferred<void>();
  let paused = false;
  const spy = vi.spyOn(globalThis.crypto.subtle, "digest").mockImplementation(async (algorithm, data) => {
    const result = await realDigest(algorithm, data);
    if (!paused) {
      paused = true;
      started.resolve();
      await gate.promise;
    }
    return result;
  });
  return {
    started: started.promise,
    resume: () => gate.resolve(),
    restore: () => spy.mockRestore(),
  };
}

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return { host, root };
}

function makeFile(name: string, content: string) {
  const buf = new TextEncoder().encode(content).buffer;
  const file = new File([content], name, { type: "text/plain" });
  Object.defineProperty(file, "arrayBuffer", { value: async () => buf.slice(0), configurable: true });
  return file;
}

async function waitFor<T>(predicate: () => T | null | undefined, timeoutMs = 2_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = predicate();
    if (value) return value;
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
  }
  throw new Error("Timed out waiting for condition");
}

describe("Audit gp33-14: AttachmentsPanel rename race, draft retention, and concurrent panel updates", () => {
  it("settle('rename') refuses to overwrite a same-named file added concurrently during await and keeps renameDraft open", async () => {
    const existing = await projectAttachmentFromBytes("notes.txt", new TextEncoder().encode("old"));
    const concurrentMcp = await projectAttachmentFromBytes("notes 2.txt", new TextEncoder().encode("from mcp"));
    const onChange = vi.fn();
    const notices: string[] = [];

    const { host, root } = mount(createElement(AttachmentsPanel, {
      attachments: [existing],
      locked: false,
      onChange,
      onDownload: () => {},
      onView: () => {},
      onNotice: (msg: string) => notices.push(msg),
    }));

    // Upload a conflicting notes.txt so the clash prompt appears.
    const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", { value: [makeFile("notes.txt", "uploaded")], configurable: true });
    act(() => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await waitFor(() => host.querySelector(".attachment-clash-actions button"));

    // Click Rename -> draft defaults to "notes 2.txt".
    const clashButtons = Array.from(host.querySelectorAll<HTMLButtonElement>(".attachment-clash-actions button"));
    act(() => { clashButtons[1].click(); });
    const renameInput = host.querySelector<HTMLInputElement>(".attachment-rename input")!;
    expect(renameInput.value).toBe("notes 2.txt");

    // Pause settle's hashing, submit rename, and concurrently add "notes 2.txt" via props (e.g. MCP).
    const pause = pauseNextDigest();
    const form = host.querySelector<HTMLFormElement>(".attachment-rename")!;
    act(() => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await pause.started;

    act(() => {
      root.render(createElement(AttachmentsPanel, {
        attachments: [existing, concurrentMcp],
        locked: false,
        onChange,
        onDownload: () => {},
        onView: () => {},
        onNotice: (msg: string) => notices.push(msg),
      }));
    });

    pause.resume();
    await waitFor(() => notices.includes(problemText("nameTaken", "notes 2.txt")));

    // Must NOT overwrite concurrentMcp!
    expect(onChange).not.toHaveBeenCalled();
    expect(notices).toContain(problemText("nameTaken", "notes 2.txt"));
    // Clash prompt and rename draft input must remain open so the user can edit the name.
    const stillOpen = host.querySelector<HTMLInputElement>(".attachment-rename input");
    expect(stillOpen).not.toBeNull();
    expect(stillOpen!.value).toBe("notes 2.txt");
  });

  it("keeps renameDraft intact when rename fails due to extension/content mismatch, and clears it on success", async () => {
    const existing = await projectAttachmentFromBytes("notes.txt", new TextEncoder().encode("old"));
    let latest: ProjectAttachment[] = [existing];
    const notices: string[] = [];

    function Host() {
      const [list, setList] = useState<ProjectAttachment[]>(latest);
      return createElement(AttachmentsPanel, {
        attachments: list,
        locked: false,
        onChange: (next: ProjectAttachment[]) => {
          latest = next;
          setList(next);
        },
        onDownload: () => {},
        onView: () => {},
        onNotice: (msg: string) => notices.push(msg),
      });
    }

    const { host } = mount(createElement(Host));

    // Upload clashing notes.txt
    const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", { value: [makeFile("notes.txt", "plain text")], configurable: true });
    act(() => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await waitFor(() => host.querySelector(".attachment-clash-actions button"));

    // Click Rename and type "notes.png" (valid name/type, fails PNG content check).
    const clashButtons = Array.from(host.querySelectorAll<HTMLButtonElement>(".attachment-clash-actions button"));
    act(() => { clashButtons[1].click(); });
    const renameInput = host.querySelector<HTMLInputElement>(".attachment-rename input")!;
    const setNativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      setNativeValue.call(renameInput, "notes.png");
      renameInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const form = host.querySelector<HTMLFormElement>(".attachment-rename")!;
    act(() => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await waitFor(() => notices.includes(problemText("content", "notes.png")));

    expect(notices).toContain(problemText("content", "notes.png"));
    expect(latest.map((a) => a.name)).toEqual(["notes.txt"]);
    // Draft input must still be open with the user's typed text.
    const keptInput = host.querySelector<HTMLInputElement>(".attachment-rename input");
    expect(keptInput).not.toBeNull();
    expect(keptInput!.value).toBe("notes.png");

    // Fix extension to notes 2.txt and submit -> succeeds and clears prompt.
    act(() => {
      setNativeValue.call(keptInput!, "notes 2.txt");
      keptInput!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => {
      host.querySelector<HTMLFormElement>(".attachment-rename")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await waitFor(() => host.querySelector(".attachment-clash") === null);
    expect(latest.map((a) => a.name)).toEqual(["notes.txt", "notes 2.txt"]);
    expect(host.querySelector(".attachment-clash")).toBeNull();
  });

  it("merges overlapping uploads resolving in the same tick and calls latest onChange/onNotice callbacks", async () => {
    const firstOnChange = vi.fn();
    const secondOnChange = vi.fn();
    const firstOnNotice = vi.fn();
    const secondOnNotice = vi.fn();

    const { host, root } = mount(createElement(AttachmentsPanel, {
      attachments: [],
      locked: false,
      onChange: firstOnChange,
      onDownload: () => {},
      onView: () => {},
      onNotice: firstOnNotice,
    }));

    const buf1 = deferred<ArrayBuffer>();
    const buf2 = deferred<ArrayBuffer>();
    const file1 = new File(["one"], "one.txt", { type: "text/plain" });
    const file2 = new File(["two"], "two.txt", { type: "text/plain" });
    Object.defineProperty(file1, "arrayBuffer", { value: () => buf1.promise, configurable: true });
    Object.defineProperty(file2, "arrayBuffer", { value: () => buf2.promise, configurable: true });

    const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", { value: [file1], configurable: true });
    act(() => { input.dispatchEvent(new Event("change", { bubbles: true })); });
    Object.defineProperty(input, "files", { value: [file2], configurable: true });
    act(() => { input.dispatchEvent(new Event("change", { bubbles: true })); });

    // Re-render with updated callbacks while both uploads are in flight.
    act(() => {
      root.render(createElement(AttachmentsPanel, {
        attachments: [],
        locked: false,
        onChange: secondOnChange,
        onDownload: () => {},
        onView: () => {},
        onNotice: secondOnNotice,
      }));
    });

    // Resolve both in the same tick without intermediate React re-renders.
    buf1.resolve(new TextEncoder().encode("one").buffer);
    buf2.resolve(new TextEncoder().encode("two").buffer);
    await waitFor(() => secondOnChange.mock.calls.length === 2);

    expect(firstOnChange).not.toHaveBeenCalled();
    expect(firstOnNotice).not.toHaveBeenCalled();
    expect(secondOnChange).toHaveBeenCalledTimes(2);
    const finalList = secondOnChange.mock.calls[1][0] as ProjectAttachment[];
    expect(finalList.map((a) => a.name).sort()).toEqual(["one.txt", "two.txt"]);
  });

  it("ignores a duplicate synchronous remove click before React re-renders", async () => {
    const existing = await projectAttachmentFromBytes("a.txt", new TextEncoder().encode("x"));
    const onChange = vi.fn();
    const onNotice = vi.fn();
    const { host } = mount(createElement(AttachmentsPanel, {
      attachments: [existing],
      locked: false,
      onChange,
      onDownload: () => {},
      onView: () => {},
      onNotice,
    }));

    const trashBtn = Array.from(host.querySelectorAll<HTMLButtonElement>(".attachment-row button")).pop()!;
    act(() => { trashBtn.click(); });
    const confirmBtn = host.querySelector<HTMLButtonElement>(".attachment-row button.danger")!;
    act(() => {
      confirmBtn.click();
      confirmBtn.click();
    });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onNotice).toHaveBeenCalledTimes(1);
  });
});
