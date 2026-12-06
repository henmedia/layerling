import { describe, expect, it } from "vitest";
import { ATTACHMENT_LIMITS, attachmentNameProblem, cleanAttachmentName, freeAttachmentName } from "@/lib/projectAttachments";
import type { ProjectAttachment } from "@/types/layerling";

/*
 * A free name for a file whose name is already at the length limit. `cleanAttachmentName` cuts a name
 * that is too long from the end of its stem, which used to cut the number off again that
 * `freeAttachmentName` had just added: every candidate was the taken name, and the loop never ended
 * (the Rename button of the panel's name clash froze the tab).
 */

function entry(name: string): ProjectAttachment {
  return { id: `attachment-${name}`, name, mediaType: "text/markdown", bytes: new Uint8Array([97]), byteLength: 1, sha256: name };
}

/**
 * A list that counts how often it is searched and gives up after `limit` searches, so the endless loop
 * shows as a failed test instead of a run that never ends.
 */
function countedList(names: readonly string[], limit = 500) {
  const list = names.map(entry);
  let searches = 0;
  const find = list.find.bind(list);
  list.find = ((...args: Parameters<typeof find>) => {
    searches += 1;
    if (searches > limit) throw new Error(`no free name after ${limit} searches`);
    return find(...args);
  }) as typeof list.find;
  return list;
}

/** A name of exactly `length` characters, extension included. */
function nameOfLength(length: number, extension = ".md") {
  return `${"a".repeat(length - extension.length)}${extension}`;
}

describe("a free name for an attachment whose name is at the length limit", () => {
  it("finds one for every length up to the limit, and for a name that is cut to it", () => {
    for (const length of [100, 117, 118, 119, 120, 121, 300]) {
      const taken = cleanAttachmentName(nameOfLength(length));
      const list = countedList([taken]);
      const free = freeAttachmentName(list, nameOfLength(length));
      expect(free, `length ${length}`).not.toBe(taken);
      expect(free.length, `length ${length}`).toBeLessThanOrEqual(ATTACHMENT_LIMITS.nameLength);
      expect(free.endsWith(" 2.md"), `length ${length}: ${free}`).toBe(true);
      // The name is one the rename field accepts as it stands.
      expect(attachmentNameProblem(free, [taken]), `length ${length}`).toBeNull();
    }
  });

  it("keeps counting when the numbered names are taken as well, into two digits", () => {
    // A full design: 32 files that are the name and its numbers 2 to 32, each as this function gives it.
    for (const length of [118, 119, 120]) {
      const names: string[] = [];
      for (let count = 0; count < ATTACHMENT_LIMITS.files; count += 1) {
        const next = freeAttachmentName(countedList(names), nameOfLength(length));
        expect(names, `length ${length}`).not.toContain(next);
        expect(next.length, `length ${length}`).toBeLessThanOrEqual(ATTACHMENT_LIMITS.nameLength);
        names.push(next);
      }
      expect(names[1].endsWith(" 2.md")).toBe(true);
      expect(names[ATTACHMENT_LIMITS.files - 1].endsWith(` ${ATTACHMENT_LIMITS.files}.md`)).toBe(true);
    }
  });

  it("gives way with the stem, not with the number or the extension", () => {
    const taken = `${"a".repeat(110)} bcdef.jpeg`;
    expect(taken.length).toBe(ATTACHMENT_LIMITS.nameLength + 1);
    const kept = cleanAttachmentName(taken);
    expect(freeAttachmentName(countedList([kept]), taken)).toBe(`${"a".repeat(110)} bc 2.jpeg`);
    // A stem that ends in a space after the cut does not get two spaces before the number.
    const spaced = `${"a".repeat(114)} bb.md`;
    expect(spaced.length).toBe(ATTACHMENT_LIMITS.nameLength);
    expect(freeAttachmentName(countedList([spaced]), spaced)).toBe(`${"a".repeat(114)} 2.md`);
  });

  it("leaves short names as they were", () => {
    const list = countedList(["notes.md", "notes 2.md", "notes 3.md"]);
    expect(freeAttachmentName(list, "notes.md")).toBe("notes 4.md");
    expect(freeAttachmentName(list, "other.md")).toBe("other.md");
  });

  it("ends even when the extension alone fills the limit", () => {
    // No attachable type has such an extension; the function is still asked with any text.
    const odd = `a.${"x".repeat(ATTACHMENT_LIMITS.nameLength - 2)}`;
    const numbered = ["2", "3", "4", "5", "6", "7", "8", "9", "1"].map((number) => cleanAttachmentName(`${number}${odd.slice(1)}`));
    expect(() => freeAttachmentName(countedList([odd, ...numbered]), odd)).not.toThrow();
  });

  it("keeps a name with an extension longer than the limit within the limit", () => {
    const name = `a.${"x".repeat(ATTACHMENT_LIMITS.nameLength + 30)}`;
    expect(cleanAttachmentName(name).length).toBe(ATTACHMENT_LIMITS.nameLength);
    expect(cleanAttachmentName(`notes.${"y".repeat(ATTACHMENT_LIMITS.nameLength - 1)}`).length).toBeLessThanOrEqual(ATTACHMENT_LIMITS.nameLength);
  });
});
