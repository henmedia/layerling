import { afterEach, describe, expect, it, vi } from "vitest";
import { AttachmentError, projectAttachmentFromBytes } from "@/lib/projectAttachments";
import { attachmentMcpCommand, type AttachmentMcpContext } from "@/lib/projectAttachmentsMcp";
import type { ProjectAttachment } from "@/types/layerling";

const text = (content: string) => new TextEncoder().encode(content);
const toBase64 = (content: string | Uint8Array) => Buffer.from(typeof content === "string" ? text(content) : content).toString("base64");

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/**
 * Intercepts the next `crypto.subtle.digest` call so a test can pause right inside
 * `await projectAttachmentFromBytes(...)`, mutate the live attachment list concurrently
 * (simulating panel edits/deletes), and then let the digest complete with the real hash.
 */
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

async function liveEditor(...files: Array<[string, string]>) {
  let list: ProjectAttachment[] = [];
  for (const [name, content] of files) list.push(await projectAttachmentFromBytes(name, text(content)));
  let saves = 0;
  const context: AttachmentMcpContext = {
    attachments: () => list,
    setAttachments: (next) => {
      list = next;
      saves += 1;
    },
  };
  return {
    list: () => list,
    setList: (next: ProjectAttachment[]) => { list = next; },
    saves: () => saves,
    run: (action: string, params: Record<string, unknown> = {}) => attachmentMcpCommand(action, params, context) as Promise<Record<string, any>>,
  };
}

describe("Audit gp33-14: attachmentMcpCommand concurrency across await", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("add_attachment preserves concurrent panel additions and removals during await", async () => {
    const editor = await liveEditor(["keep.txt", "keep"], ["delete-me.txt", "bye"]);
    const concurrentAdded = await projectAttachmentFromBytes("panel.txt", text("from panel"));

    const pause = pauseNextDigest();
    const pending = editor.run("add_attachment", { name: "mcp.txt", base64: toBase64("from mcp") });
    await pause.started;

    // Concurrent panel edit while MCP is hashing: remove delete-me.txt and add panel.txt.
    editor.setList([editor.list()[0], concurrentAdded]);
    pause.resume();

    const result = await pending;
    expect(result.attachment.name).toBe("mcp.txt");
    expect(editor.list().map((entry) => entry.name)).toEqual(["keep.txt", "panel.txt", "mcp.txt"]);
  });

  it("add_attachment with replace: true preserves concurrent edits to other files", async () => {
    const editor = await liveEditor(["notes.md", "v1"], ["other.txt", "old-other"]);
    const panelAdded = await projectAttachmentFromBytes("panel.txt", text("added"));

    const pause = pauseNextDigest();
    const pending = editor.run("add_attachment", { name: "notes.md", base64: toBase64("v2"), replace: true });
    await pause.started;

    // Concurrent panel delete of other.txt and add of panel.txt.
    editor.setList([editor.list()[0], panelAdded]);
    pause.resume();

    const result = await pending;
    expect(result.replaced).toBe(true);
    expect(editor.list().map((entry) => entry.name)).toEqual(["notes.md", "panel.txt"]);
    expect(new TextDecoder().decode(editor.list()[0].bytes)).toBe("v2");
  });

  it("add_attachment without replace refuses a same-named file added concurrently during await", async () => {
    const editor = await liveEditor();
    const concurrent = await projectAttachmentFromBytes("race.txt", text("panel version"));

    const pause = pauseNextDigest();
    const pending = editor.run("add_attachment", { name: "race.txt", base64: toBase64("mcp version") });
    await pause.started;

    editor.setList([concurrent]);
    pause.resume();

    await expect(pending).rejects.toThrow(/already attached; pass replace: true/);
    expect(editor.saves()).toBe(0);
    expect(new TextDecoder().decode(editor.list()[0].bytes)).toBe("panel version");
  });

  it("add_attachment with replace: true handles concurrent rename of the old file without duplicating its id", async () => {
    const editor = await liveEditor(["notes.md", "v1"]);
    const originalId = editor.list()[0].id;
    const renamed = await projectAttachmentFromBytes("archived.md", text("v1"), originalId);

    const pause = pauseNextDigest();
    const pending = editor.run("add_attachment", { name: "notes.md", base64: toBase64("v2"), replace: true });
    await pause.started;

    // Original notes.md was renamed to archived.md (keeping originalId) while MCP was hashing.
    editor.setList([renamed]);
    pause.resume();

    const result = await pending;
    expect(result.replaced).toBe(false);
    expect(editor.list().map((entry) => entry.name)).toEqual(["archived.md", "notes.md"]);
    // Distinct IDs so .lyl export never fails with Duplicate attachment ID.
    expect(editor.list()[1].id).not.toBe(originalId);
  });

  it("rename_attachment preserves concurrent panel edits and refuses if the target was deleted concurrently", async () => {
    const editor = await liveEditor(["notes.md", "body"], ["other.txt", "x"]);
    const panelAdded = await projectAttachmentFromBytes("panel.txt", text("added"));

    // Case 1: other.txt removed & panel.txt added concurrently while renaming notes.md -> guide.md
    const pause1 = pauseNextDigest();
    const pending1 = editor.run("rename_attachment", { name: "notes.md", newName: "guide.md" });
    await pause1.started;
    editor.setList([editor.list()[0], panelAdded]);
    pause1.resume();

    const res1 = await pending1;
    expect(res1.attachment.name).toBe("guide.md");
    expect(editor.list().map((entry) => entry.name)).toEqual(["guide.md", "panel.txt"]);
    pause1.restore();

    // Case 2: target guide.md deleted concurrently during rename -> must reject and NOT resurrect it
    const savesBefore = editor.saves();
    const pause2 = pauseNextDigest();
    const pending2 = editor.run("rename_attachment", { name: "guide.md", newName: "manual.md" });
    await pause2.started;
    editor.setList([panelAdded]);
    pause2.resume();

    await expect(pending2).rejects.toThrow(/No attachment/);
    expect(editor.saves()).toBe(savesBefore);
    expect(editor.list().map((entry) => entry.name)).toEqual(["panel.txt"]);
  });

  it("rename_attachment refuses a concurrently added conflicting name and keeps concurrently replaced bytes", async () => {
    const editor = await liveEditor(["notes.md", "v1"]);
    const id = editor.list()[0].id;
    const conflict = await projectAttachmentFromBytes("target.md", text("other"));

    // Case 1: target.md added concurrently during rename -> must reject with nameTaken
    const pause1 = pauseNextDigest();
    const pending1 = editor.run("rename_attachment", { id, newName: "target.md" });
    await pause1.started;
    editor.setList([editor.list()[0], conflict]);
    pause1.resume();

    const err = await pending1.catch((caught: unknown) => caught);
    expect(err).toBeInstanceOf(AttachmentError);
    expect((err as AttachmentError).problem).toBe("nameTaken");
    expect(editor.list().map((entry) => entry.name)).toEqual(["notes.md", "target.md"]);
    pause1.restore();

    // Case 2: notes.md content replaced with "v2" concurrently during rename to readme.md -> must NOT clobber v2 back to v1
    const updated = await projectAttachmentFromBytes("notes.md", text("v2"), id);
    const pause2 = pauseNextDigest();
    const pending2 = editor.run("rename_attachment", { id, newName: "readme.md" });
    await pause2.started;
    editor.setList([updated, conflict]);
    pause2.resume();

    await pending2;
    expect(editor.list()[0].name).toBe("readme.md");
    expect(new TextDecoder().decode(editor.list()[0].bytes)).toBe("v2");
  });
});
