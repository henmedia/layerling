/**
 * Text written piece by piece straight into bytes. An export of a million triangles used to make one string
 * for every point and every triangle, join them into one text of some hundred megabytes and encode that
 * again: three times the file in memory, and past half a gigabyte the browser cannot hold the text as one
 * string at all ("Invalid string length"). Here the pieces gather in a short text that is encoded into a
 * block of bytes whenever it is full; the file is put together from the blocks once, at the end.
 */
const PENDING_CHARS = 1 << 16;
const BLOCK_BYTES = 1 << 22;

export class TextChunks {
  private readonly encoder = new TextEncoder();
  private readonly blocks: Uint8Array[] = [];
  private block = new Uint8Array(BLOCK_BYTES);
  private used = 0;
  private pending = "";

  write(text: string) {
    this.pending += text;
    if (this.pending.length >= PENDING_CHARS) this.flush();
  }

  private flush() {
    let text = this.pending;
    this.pending = "";
    while (text.length > 0) {
      const { read, written } = this.encoder.encodeInto(text, this.block.subarray(this.used));
      this.used += written;
      if (read === text.length) return;
      // The block is full (or too short for the next character): keep what it holds and go on in a new one.
      text = text.slice(read);
      this.blocks.push(this.block.subarray(0, this.used));
      this.block = new Uint8Array(BLOCK_BYTES);
      this.used = 0;
    }
  }

  /** The bytes of everything written, as UTF-8. The writer is not used again after this. */
  bytes(): Uint8Array {
    this.flush();
    const total = this.blocks.reduce((sum, block) => sum + block.length, this.used);
    const result = new Uint8Array(total);
    let offset = 0;
    for (const block of this.blocks) {
      result.set(block, offset);
      offset += block.length;
    }
    result.set(this.block.subarray(0, this.used), offset);
    this.blocks.length = 0;
    return result;
  }
}
