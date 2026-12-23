// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AttachmentsPanel, problemText } from "@/components/workplane/AttachmentsPanel";
import { ATTACHMENT_LIMITS, attachmentProblemText, projectAttachmentFromBytes, withAttachmentAdded } from "@/lib/projectAttachments";
import { attachmentMcpCommand } from "@/lib/projectAttachmentsMcp";
import type { ProjectAttachment } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  vi.restoreAllMocks();
});

/** The editor's part (`updateProjectAttachments`): the list is kept at once, the panel is drawn anew a moment later. */
function mountEditor(start: ProjectAttachment[]) {
  const editor = { now: () => start as readonly ProjectAttachment[], set: (_next: ProjectAttachment[]) => {}, notices: [] as string[] };
  function Host() {
    const [list, setList] = useState<ProjectAttachment[]>(start);
    const ref = useRef(list);
    editor.now = () => ref.current;
    editor.set = (next) => { ref.current = next; setList(next); };
    return createElement(AttachmentsPanel, {
      attachments: list,
      currentAttachments: () => ref.current,
      locked: false,
      onChange: editor.set,
      onDownload: () => {},
      onView: () => {},
      onNotice: (message: string) => editor.notices.push(message),
    });
  }
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(createElement(Host)));
  cleanups.push(() => { act(() => root.unmount()); host.remove(); });
  return { host, editor };
}

function choose(host: HTMLElement, files: File[]) {
  const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
  Object.defineProperty(input, "files", { value: files, configurable: true });
  act(() => { input.dispatchEvent(new Event("change", { bubbles: true })); });
}

async function until(done: () => boolean) {
  for (let turn = 0; turn < 300 && !done(); turn += 1) await act(async () => { await new Promise((resolve) => setTimeout(resolve, 5)); });
  expect(done()).toBe(true);
}

function sizedFile(name: string, size: number, read: () => Promise<ArrayBuffer>) {
  const file = new File([], name);
  Object.defineProperty(file, "size", { value: size, configurable: true });
  Object.defineProperty(file, "arrayBuffer", { value: read, configurable: true });
  return file;
}

describe("Audit gp33-14: the panel and MCP at the same moment", () => {
  it("an upload that ends before the panel shows a file added over MCP keeps that file", async () => {
    const { host, editor } = mountEditor([]);
    let read!: (bytes: ArrayBuffer) => void;
    choose(host, [sizedFile("panel.txt", 5, () => new Promise((done) => { read = done; }))]);
    // The panel's file is hashed; while it is, the MCP file goes into the editor's list, and the panel is not drawn anew yet.
    const mcp = await projectAttachmentFromBytes("mcp.txt", new TextEncoder().encode("from mcp"));
    const realDigest = globalThis.crypto.subtle.digest.bind(globalThis.crypto.subtle);
    vi.spyOn(globalThis.crypto.subtle, "digest").mockImplementation(async (algorithm, data) => {
      const result = await realDigest(algorithm, data);
      editor.set(withAttachmentAdded(editor.now(), mcp));
      return result;
    });
    await act(async () => { read(new TextEncoder().encode("panel").buffer as ArrayBuffer); await new Promise((resolve) => setTimeout(resolve, 20)); });
    await until(() => editor.now().some((entry) => entry.name === "panel.txt"));
    expect(editor.now().map((entry) => entry.name).sort()).toEqual(["mcp.txt", "panel.txt"]);
  });

  it("a removal in the panel keeps a file added over MCP that the panel does not show yet", async () => {
    const old = await projectAttachmentFromBytes("old.txt", new TextEncoder().encode("old"));
    const { host, editor } = mountEditor([old]);
    act(() => { Array.from(host.querySelectorAll<HTMLButtonElement>(".attachment-row button")).pop()!.click(); });
    const confirm = host.querySelector<HTMLButtonElement>(".attachment-row button.danger")!;
    const mcp = await projectAttachmentFromBytes("mcp.txt", new TextEncoder().encode("from mcp"));
    act(() => { editor.set(withAttachmentAdded(editor.now(), mcp)); confirm.click(); });
    expect(editor.now().map((entry) => entry.name)).toEqual(["mcp.txt"]);
  });

  it("the MCP command sees a change of the panel at once", async () => {
    const old = await projectAttachmentFromBytes("old.txt", new TextEncoder().encode("old"));
    const { host, editor } = mountEditor([old]);
    act(() => { Array.from(host.querySelectorAll<HTMLButtonElement>(".attachment-row button")).pop()!.click(); });
    const command = attachmentMcpCommand("add_attachment", { name: "mcp.txt", base64: btoa("from mcp") }, { attachments: () => editor.now(), setAttachments: (next) => editor.set(next) });
    await act(async () => { host.querySelector<HTMLButtonElement>(".attachment-row button.danger")!.click(); await command; });
    expect(editor.now().map((entry) => entry.name)).toEqual(["mcp.txt"]);
  });
});

describe("Audit gp33-14: the editor's list of files", () => {
  const editor = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8").replace(/\r\n/g, "\n");

  it("is written only together with the state, never afterwards from what was drawn", () => {
    expect(editor).not.toContain("projectAttachmentsRef.current = projectAttachments;");
    const setters = editor.match(/^.*\bsetProjectAttachments\((?!\))/gm) ?? [];
    const pairs = editor.match(/projectAttachmentsRef\.current = (\w+);\n\s*setProjectAttachments\(\1\);/g) ?? [];
    expect(setters.length).toBeGreaterThanOrEqual(3);
    expect(pairs).toHaveLength(setters.length);
  });

  it("is what the panel is given", () => {
    expect(editor).toContain("currentAttachments={() => projectAttachmentsRef.current}");
  });
});

describe("Audit gp33-14: many large files chosen at once", () => {
  const MB = 1024 * 1024;
  const picture = (size: number) => async () => {
    const bytes = new Uint8Array(size);
    bytes.set([0xff, 0xd8, 0xff]);
    return bytes.buffer;
  };

  it("reads only the files the design still has room for, and refuses the same ones as before", async () => {
    const { host, editor } = mountEditor([]);
    let readBytes = 0;
    // A folder of 40 photos of 12 MB: five fit into 64 MB, a small one after them as well.
    const files = Array.from({ length: 40 }, (_, index) => sizedFile(`photo ${index}.jpg`, 12 * MB, () => { readBytes += 12 * MB; return picture(12 * MB)(); }));
    const small = sizedFile("last.jpg", 1 * MB, () => { readBytes += 1 * MB; return picture(1 * MB)(); });
    choose(host, [...files, small]);
    await until(() => editor.now().length > 0);
    expect(editor.now().map((entry) => entry.name)).toEqual(["photo 0.jpg", "photo 1.jpg", "photo 2.jpg", "photo 3.jpg", "photo 4.jpg", "last.jpg"]);
    expect(editor.notices.filter((notice) => notice === problemText("tooMuch", "photo 5.jpg"))).toHaveLength(35);
    expect(readBytes).toBe(61 * MB);
  }, 30_000);

  it("still reads a file whose name is attached already, however full the design is: replacing counts only the difference", async () => {
    const attached = await projectAttachmentFromBytes("photo.jpg", new Uint8Array(await picture(16 * MB)()));
    const others = await Promise.all([1, 2, 3].map(async (number) => projectAttachmentFromBytes(`other ${number}.jpg`, new Uint8Array(await picture(16 * MB)()))));
    const { host, editor } = mountEditor([attached, ...others]);
    choose(host, [sizedFile("photo.jpg", 2 * MB, picture(2 * MB)), sizedFile("new.jpg", 1 * MB, picture(1 * MB))]);
    await until(() => host.querySelector(".attachment-clash") !== null);
    expect(editor.notices).toEqual([problemText("tooMuch", "new.jpg")]);
    act(() => { host.querySelector<HTMLButtonElement>(".attachment-clash button.danger")!.click(); });
    await until(() => editor.now()[0].byteLength === 2 * MB);
    expect(editor.now()).toHaveLength(4);
  }, 30_000);

  it("the number of files counts the same way", async () => {
    const full = await Promise.all(Array.from({ length: ATTACHMENT_LIMITS.files - 1 }, (_, index) => projectAttachmentFromBytes(`n${index}.txt`, new TextEncoder().encode(`${index}`))));
    const { host, editor } = mountEditor(full);
    let reads = 0;
    const text = (value: string) => async () => { reads += 1; return new TextEncoder().encode(value).buffer as ArrayBuffer; };
    // The first of the new ones takes the last place; the second is refused; the one with an attached name and the same content says so.
    choose(host, [sizedFile("a.txt", 1, text("a")), sizedFile("b.txt", 1, text("b")), sizedFile("N3.txt", 1, text("3"))]);
    await until(() => editor.now().length === ATTACHMENT_LIMITS.files);
    expect(editor.now().at(-1)!.name).toBe("a.txt");
    expect(editor.notices).toContain(problemText("tooMany", "b.txt"));
    expect(attachmentProblemText("tooMany")).toContain("32");
    expect(reads).toBe(2);
  });

  it("two files of one name in the same choice count once, as only the first of them is added", async () => {
    const start = await Promise.all(Array.from({ length: ATTACHMENT_LIMITS.files - 2 }, (_, index) => projectAttachmentFromBytes(`n${index}.txt`, new TextEncoder().encode(`${index}`))));
    const { host, editor } = mountEditor(start);
    const text = (value: string) => async () => new TextEncoder().encode(value).buffer as ArrayBuffer;
    choose(host, [sizedFile("a.txt", 1, text("a")), sizedFile("A.txt", 1, text("a")), sizedFile("b.txt", 1, text("b"))]);
    await until(() => editor.now().length > start.length);
    expect(editor.now().slice(start.length).map((entry) => entry.name)).toEqual(["a.txt", "b.txt"]);
    expect(editor.notices).not.toContain(problemText("tooMany", "b.txt"));
  });
});
