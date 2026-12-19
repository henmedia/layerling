import { describe, expect, it } from "vitest";
import { projectAttachmentFromBytes } from "@/lib/projectAttachments";
import { attachmentMcpCommand, type AttachmentMcpContext } from "@/lib/projectAttachmentsMcp";
import type { ProjectAttachment } from "@/types/layerling";

describe("Audit gp18-08: rename_attachment idempotency", () => {
  it("changes nothing and does not trigger setAttachments when newName cleans to the existing name", async () => {
    let list: ProjectAttachment[] = [
      await projectAttachmentFromBytes("notes.md", new TextEncoder().encode("hello")),
    ];
    let saves = 0;
    const context: AttachmentMcpContext = {
      attachments: () => list,
      setAttachments: (next) => {
        list = next;
        saves += 1;
      },
    };
    const before = list[0];

    const same = (await attachmentMcpCommand("rename_attachment", { name: "notes.md", newName: "notes.md" }, context)) as Record<string, any>;
    expect(saves).toBe(0);
    expect(list[0]).toBe(before);
    expect(same).toEqual(expect.objectContaining({ previousName: "notes.md", unchanged: true }));

    const trimmed = (await attachmentMcpCommand("rename_attachment", { id: before.id, newName: "  ../../notes.md  " }, context)) as Record<string, any>;
    expect(saves).toBe(0);
    expect(list[0]).toBe(before);
    expect(trimmed).toEqual(expect.objectContaining({ previousName: "notes.md", unchanged: true }));

    // A case-only rename still changes the name and saves once.
    const cased = (await attachmentMcpCommand("rename_attachment", { id: before.id, newName: "Notes.md" }, context)) as Record<string, any>;
    expect(saves).toBe(1);
    expect(list[0].name).toBe("Notes.md");
    expect(cased).toEqual(expect.objectContaining({ previousName: "notes.md", unchanged: false }));
  });
});
