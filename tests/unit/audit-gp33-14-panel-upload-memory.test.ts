// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AttachmentsPanel, problemText } from "@/components/workplane/AttachmentsPanel";
import { ATTACHMENT_LIMITS, projectAttachmentFromBytes } from "@/lib/projectAttachments";
import type { ProjectAttachment } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  vi.restoreAllMocks();
});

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

function makeFakeSizedFile(name: string, size: number, arrayBuffer: () => Promise<ArrayBuffer>) {
  const file = new File([], name);
  Object.defineProperty(file, "size", { value: size, configurable: true });
  Object.defineProperty(file, "arrayBuffer", { value: arrayBuffer, configurable: true });
  return file;
}

describe("Audit gp33-14: AttachmentsPanel pre-validates files before arrayBuffer and avoids 2x batch buffers", () => {
  it("refuses disallowed types, invalid names, empty files, and over-limit files before calling file.arrayBuffer()", async () => {
    const onChange = vi.fn();
    const notices: string[] = [];
    const { host } = mount(createElement(AttachmentsPanel, {
      attachments: [],
      locked: false,
      onChange,
      onDownload: () => {},
      onView: () => {},
      onNotice: (msg: string) => notices.push(msg),
    }));

    const readSpy = vi.fn(async () => new ArrayBuffer(8));
    const files = [
      makeFakeSizedFile("movie.mp4", 500 * 1024 * 1024, readSpy),
      makeFakeSizedFile("README", 1024, readSpy),
      makeFakeSizedFile("empty.txt", 0, readSpy),
      makeFakeSizedFile("huge.txt", ATTACHMENT_LIMITS.textBytes + 1, readSpy),
      makeFakeSizedFile("huge.png", ATTACHMENT_LIMITS.pictureBytes + 1, readSpy),
      makeFakeSizedFile("huge.pdf", ATTACHMENT_LIMITS.pdfBytes + 1, readSpy),
    ];

    const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", { value: files, configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(readSpy).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(notices).toEqual([
      problemText("type", "movie.mp4"),
      problemText("name", "README"),
      problemText("empty", "empty.txt"),
      problemText("tooBig", "huge.txt"),
      problemText("tooBig", "huge.png"),
      problemText("tooBig", "huge.pdf"),
    ]);
  });

  it("adopts freshly read file buffers without making a second copy across a batch while preserving default copy safety", async () => {
    // External callers of projectAttachmentFromBytes still get an isolated copy by default,
    // and subarray views are still copied even with copyBytes: false so oversized parent buffers are not pinned.
    const external = new TextEncoder().encode("immutable");
    const made = await projectAttachmentFromBytes("ext.txt", external);
    expect(made.bytes.buffer).not.toBe(external.buffer);
    external[0] = 0x58;
    expect(made.bytes[0]).toBe(0x69);

    const bigBacking = new Uint8Array(1024).fill(0x61);
    const sub = bigBacking.subarray(10, 15);
    const fromSub = await projectAttachmentFromBytes("sub.txt", sub, undefined, { copyBytes: false });
    expect(fromSub.bytes.buffer).not.toBe(bigBacking.buffer);
    expect(fromSub.bytes.buffer.byteLength).toBe(5);

    const onChange = vi.fn();
    const { host } = mount(createElement(AttachmentsPanel, {
      attachments: [],
      locked: false,
      onChange,
      onDownload: () => {},
      onView: () => {},
      onNotice: () => {},
    }));

    const bufA = new TextEncoder().encode("alpha").buffer;
    const bufB = new TextEncoder().encode("beta").buffer;
    const fileA = makeFakeSizedFile("a.txt", bufA.byteLength, async () => bufA);
    const fileB = makeFakeSizedFile("b.txt", bufB.byteLength, async () => bufB);

    const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", { value: [fileA, fileB], configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(onChange).toHaveBeenCalledTimes(1);
    const next = onChange.mock.calls[0][0] as ProjectAttachment[];
    expect(next.map((a) => a.name)).toEqual(["a.txt", "b.txt"]);
    // Each attachment reuses the freshly read ArrayBuffer instead of holding a duplicate copy.
    expect(next[0].bytes.buffer).toBe(bufA);
    expect(next[1].bytes.buffer).toBe(bufB);
  });

  it("skips hashing and validation if panel unmounts while file.arrayBuffer() is pending", async () => {
    let resolveBuf!: (buf: ArrayBuffer) => void;
    const file = makeFakeSizedFile("notes.txt", 5, () => new Promise<ArrayBuffer>((res) => { resolveBuf = res; }));
    const digestSpy = vi.spyOn(globalThis.crypto.subtle, "digest");

    const onChange = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(createElement(AttachmentsPanel, {
      attachments: [],
      locked: false,
      onChange,
      onDownload: () => {},
      onView: () => {},
      onNotice: () => {},
    })));
    cleanups.push(() => { host.remove(); });

    const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    act(() => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });

    act(() => root.unmount());
    resolveBuf(new TextEncoder().encode("hello").buffer);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(digestSpy).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });
});
