/**
 * Writes an animated GIF (Discussion #3031): one palette for the whole film, so nothing flickers from picture to
 * picture, and it plays without end. No dithering: the bodies are drawn in few colours, and noise would make the file
 * several times larger.
 */

/** A palette of up to 256 colours, and the entry nearest to a colour. */
export type GifPalette = { colors: Uint8Array; size: number; indexOf: (r: number, g: number, b: number) => number };

/** Colours are counted and looked up in cells of four steps per channel. */
const CELL_BITS = 6;
const CELL_SHIFT = 8 - CELL_BITS;
const CELL_COUNT = 1 << (3 * CELL_BITS);
const cellOf = (r: number, g: number, b: number) => ((r >> CELL_SHIFT) << (2 * CELL_BITS)) | ((g >> CELL_SHIFT) << CELL_BITS) | (b >> CELL_SHIFT);

type ColorBox = { cells: number[]; weight: number; mean: [number, number, number]; axis: 0 | 1 | 2; error: number };

/** The palette for these pictures (RGBA): the box of colours that is furthest from its own mean is halved until there are enough. */
export function gifPaletteOf(pictures: readonly ArrayLike<number>[], maxColors = 256): GifPalette {
  const limit = Math.max(1, Math.min(256, Math.floor(maxColors)));
  const count = new Float64Array(CELL_COUNT);
  const sums = [new Float64Array(CELL_COUNT), new Float64Array(CELL_COUNT), new Float64Array(CELL_COUNT)];
  for (const picture of pictures) {
    for (let at = 0; at + 3 < picture.length; at += 4) {
      const cell = cellOf(picture[at], picture[at + 1], picture[at + 2]);
      count[cell] += 1;
      sums[0][cell] += picture[at];
      sums[1][cell] += picture[at + 1];
      sums[2][cell] += picture[at + 2];
    }
  }
  const boxOf = (cells: number[]): ColorBox => {
    let weight = 0;
    const total = [0, 0, 0];
    const squares = [0, 0, 0];
    for (const cell of cells) {
      const n = count[cell];
      weight += n;
      for (let axis = 0; axis < 3; axis += 1) {
        const value = sums[axis][cell] / n;
        total[axis] += value * n;
        squares[axis] += value * value * n;
      }
    }
    const errors = [0, 1, 2].map((axis) => Math.max(0, squares[axis] - (total[axis] * total[axis]) / Math.max(1, weight)));
    const axis = (errors[0] >= errors[1] && errors[0] >= errors[2] ? 0 : errors[1] >= errors[2] ? 1 : 2) as 0 | 1 | 2;
    const mean = total.map((value) => value / Math.max(1, weight)) as [number, number, number];
    return { cells, weight, mean, axis, error: cells.length > 1 ? errors[axis] : 0 };
  };
  const used: number[] = [];
  for (let cell = 0; cell < CELL_COUNT; cell += 1) if (count[cell] > 0) used.push(cell);
  const boxes = used.length ? [boxOf(used)] : [];
  while (boxes.length < limit && boxes.length) {
    let worst = 0;
    for (let index = 1; index < boxes.length; index += 1) if (boxes[index].error > boxes[worst].error) worst = index;
    const box = boxes[worst];
    if (box.error <= 0) break;
    const low: number[] = [];
    const high: number[] = [];
    for (const cell of box.cells) (sums[box.axis][cell] / count[cell] <= box.mean[box.axis] ? low : high).push(cell);
    if (!low.length || !high.length) {
      box.error = 0;
      continue;
    }
    boxes.splice(worst, 1, boxOf(low), boxOf(high));
  }
  const size = Math.max(1, boxes.length);
  const colors = new Uint8Array(256 * 3);
  boxes.forEach((box, index) => box.mean.forEach((value, axis) => { colors[index * 3 + axis] = Math.round(value); }));

  const nearest = new Int16Array(CELL_COUNT).fill(-1);
  const indexOf = (r: number, g: number, b: number) => {
    const cell = cellOf(r, g, b);
    const known = nearest[cell];
    if (known >= 0) return known;
    // The cell's own mean where it was counted, else its middle: not the first colour that happens to ask.
    const n = count[cell];
    const half = 1 << (CELL_SHIFT - 1);
    const red = n ? sums[0][cell] / n : ((r >> CELL_SHIFT) << CELL_SHIFT) + half;
    const green = n ? sums[1][cell] / n : ((g >> CELL_SHIFT) << CELL_SHIFT) + half;
    const blue = n ? sums[2][cell] / n : ((b >> CELL_SHIFT) << CELL_SHIFT) + half;
    let best = 0;
    let bestDistance = Infinity;
    for (let index = 0; index < size; index += 1) {
      const dr = colors[index * 3] - red;
      const dg = colors[index * 3 + 1] - green;
      const db = colors[index * 3 + 2] - blue;
      const distance = dr * dr + dg * dg + db * db;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    }
    nearest[cell] = best;
    return best;
  };
  return { colors, size, indexOf };
}

/** Bytes that grow as they are written. */
class ByteSink {
  private bytes = new Uint8Array(1 << 16);
  length = 0;

  private room(extra: number) {
    if (this.length + extra <= this.bytes.length) return;
    const next = new Uint8Array(Math.max(this.bytes.length * 2, this.length + extra));
    next.set(this.bytes.subarray(0, this.length));
    this.bytes = next;
  }

  byte(value: number) {
    this.room(1);
    this.bytes[this.length] = value;
    this.length += 1;
  }

  short(value: number) {
    this.byte(value & 0xff);
    this.byte((value >> 8) & 0xff);
  }

  all(values: ArrayLike<number>) {
    this.room(values.length);
    this.bytes.set(values, this.length);
    this.length += values.length;
  }

  text(value: string) {
    for (let index = 0; index < value.length; index += 1) this.byte(value.charCodeAt(index));
  }

  taken() {
    return this.bytes.slice(0, this.length);
  }
}

const MIN_CODE_SIZE = 8;
const CLEAR_CODE = 1 << MIN_CODE_SIZE;
const END_CODE = CLEAR_CODE + 1;
const MAX_CODES = 4096;

/** The picture's palette numbers as the GIF's LZW code stream, in its blocks of up to 255 bytes. */
function writeLzw(sink: ByteSink, pixels: Uint8Array, table: Int16Array) {
  // `table` holds the code for "the string so far + this pixel"; the keys used are cleared again one by one.
  const usedKeys = new Int32Array(MAX_CODES);
  let usedCount = 0;
  const forget = () => {
    for (let index = 0; index < usedCount; index += 1) table[usedKeys[index]] = 0;
    usedCount = 0;
  };
  const block = new Uint8Array(255);
  let blockLength = 0;
  let bits = 0;
  let bitCount = 0;
  let codeSize = MIN_CODE_SIZE + 1;
  let nextCode = END_CODE + 1;
  const flushBlock = () => {
    if (!blockLength) return;
    sink.byte(blockLength);
    sink.all(block.subarray(0, blockLength));
    blockLength = 0;
  };
  const emit = (code: number) => {
    bits |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      block[blockLength] = bits & 0xff;
      blockLength += 1;
      if (blockLength === 255) flushBlock();
      bits >>>= 8;
      bitCount -= 8;
    }
  };

  sink.byte(MIN_CODE_SIZE);
  emit(CLEAR_CODE);
  let prefix = pixels[0];
  for (let index = 1; index < pixels.length; index += 1) {
    const pixel = pixels[index];
    const key = (prefix << 8) | pixel;
    const known = table[key];
    if (known) {
      prefix = known;
      continue;
    }
    emit(prefix);
    if (nextCode < MAX_CODES) {
      table[key] = nextCode;
      usedKeys[usedCount] = key;
      usedCount += 1;
      if (nextCode === 1 << codeSize) codeSize += 1;
      nextCode += 1;
    } else {
      emit(CLEAR_CODE);
      forget();
      codeSize = MIN_CODE_SIZE + 1;
      nextCode = END_CODE + 1;
    }
    prefix = pixel;
  }
  emit(prefix);
  // The reader adds its entry one code later than the writer, so the end may need the wider code already.
  if (nextCode < MAX_CODES && nextCode === 1 << codeSize) codeSize += 1;
  emit(END_CODE);
  if (bitCount > 0) {
    block[blockLength] = bits & 0xff;
    blockLength += 1;
  }
  flushBlock();
  sink.byte(0);
  forget();
}

/** An animated GIF, picture by picture; `delay` is how long each one stands, in hundredths of a second. */
export class GifWriter {
  private readonly sink = new ByteSink();
  private readonly pixels: Uint8Array;
  private readonly table = new Int16Array(MAX_CODES << 8);

  constructor(
    readonly width: number,
    readonly height: number,
    private readonly palette: GifPalette,
    private readonly delay: number,
  ) {
    this.pixels = new Uint8Array(width * height);
    const { sink } = this;
    sink.text("GIF89a");
    sink.short(width);
    sink.short(height);
    // One table of 256 colours for all pictures.
    sink.byte(0xf7);
    sink.byte(0);
    sink.byte(0);
    sink.all(palette.colors);
    // Plays without end.
    sink.byte(0x21);
    sink.byte(0xff);
    sink.byte(11);
    sink.text("NETSCAPE2.0");
    sink.byte(3);
    sink.byte(1);
    sink.short(0);
    sink.byte(0);
  }

  /** Bytes written so far. */
  get length() {
    return this.sink.length;
  }

  add(rgba: ArrayLike<number>) {
    const { sink, pixels, palette } = this;
    for (let index = 0, at = 0; index < pixels.length; index += 1, at += 4) pixels[index] = palette.indexOf(rgba[at], rgba[at + 1], rgba[at + 2]);
    sink.byte(0x21);
    sink.byte(0xf9);
    sink.byte(4);
    // Each picture covers the one before whole.
    sink.byte(0x04);
    sink.short(this.delay);
    sink.byte(0);
    sink.byte(0);
    sink.byte(0x2c);
    sink.short(0);
    sink.short(0);
    sink.short(this.width);
    sink.short(this.height);
    sink.byte(0);
    writeLzw(sink, pixels, this.table);
  }

  finish() {
    this.sink.byte(0x3b);
    return this.sink.taken();
  }
}
