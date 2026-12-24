import { createHash, randomUUID } from "crypto";

/**
 * The hidden files of the shared project store that a design, a copy or a picture is written to before it is put in its
 * place: `.Box.lyl.<id>.tmp`. store.php makes the same (temporary_starts), since both may serve one data folder and
 * each takes away what a request of the other has left.
 */

/** The longest file name on the disk of a Linux server, in bytes: a Chinese, Japanese or Thai character takes three. */
const FILE_NAME_BYTES = 255;
/** What comes to a design's file name: the two dots, the longer id of the two servers (a UUID) and the ending. */
const TEMPORARY_BYTES = 1 + 1 + 36 + 4;

/**
 * How the hidden files of this one can begin, the one to write under first. Where the name would get too long for the
 * disk, a short sum of it stands for it; what lies there under the full name, from before or from a disk that counts
 * otherwise, is still this one's.
 */
export function temporaryStarts(fileName: string) {
  const full = `.${fileName}.`;
  const short = `.${createHash("sha256").update(fileName, "utf8").digest("hex").slice(0, 32)}.`;
  return Buffer.byteLength(fileName, "utf8") + TEMPORARY_BYTES <= FILE_NAME_BYTES ? [full, short] : [short, full];
}

/** A hidden name of its own for each call, so two requests at once never write into one file. */
export function temporaryName(fileName: string) {
  return `${temporaryStarts(fileName)[0]}${randomUUID()}.tmp`;
}
