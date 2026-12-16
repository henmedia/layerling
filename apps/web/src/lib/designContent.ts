import { strFromU8, strToU8 } from "fflate";
import { unzipBoundedEntries } from "@/lib/boundedUnzip";

// Apart from the backups' rules (fileBackupRules.ts), which the start page reads at once: this one unpacks a package.
const PACKAGE_PICTURE = "thumbnail.png";
// As much as a .lyl may unpack to when it is opened: a design let in there is compared by its content here too.
const MAX_CONTENT_UNPACKED_BYTES = 1024 * 1024 * 1024;

/**
 * What a .lyl package holds of the design, to tell two saves apart: every file in it by name, without the picture
 * and without the time it was last changed, which a save writes anew even when nothing else changed. A package that
 * is no ZIP (an old JSON design) counts as it is. Its times (created, last changed) are left out too.
 */
export function designContentOf(bytes: Uint8Array): Uint8Array {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipBoundedEntries(bytes, {
      filter: (file) => file.name !== PACKAGE_PICTURE,
      maxTotalBytes: MAX_CONTENT_UNPACKED_BYTES,
    });
  } catch {
    return bytes;
  }
  const parts: Uint8Array[] = [];
  for (const name of Object.keys(files).sort()) {
    let content = files[name];
    if (name.endsWith(".json")) {
      try {
        const parsed = JSON.parse(strFromU8(content)) as { metadata?: Record<string, unknown> };
        if (parsed && typeof parsed === "object" && parsed.metadata && typeof parsed.metadata === "object") {
          delete parsed.metadata.modifiedAt;
          delete parsed.metadata.createdAt;
          content = strToU8(JSON.stringify(parsed));
        }
      } catch {
        // Not JSON after all: it counts as it is.
      }
    }
    parts.push(strToU8(`${name}\0${content.byteLength}\0`), content);
  }
  const total = parts.reduce((sum, part) => sum + part.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.byteLength;
  }
  return out;
}
