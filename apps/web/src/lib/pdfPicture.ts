import { Unzlib } from "fflate";

/*
 * The first page of a PDF as a picture true to scale, for the tool insert window (Discussion #3249): a scan of a sheet
 * the tools were traced on with a pen, or a drawing. A PDF states its page's size, so nothing has to be measured.
 *
 * This is a small reader of its own, not a PDF viewer: it draws the pictures and the lines and areas of the page, and
 * leaves out letters, shadings and patterns, which are no outlines of tools. Pictures are read as scanners and apps on a
 * phone mostly store them (JPEG, or packed with Flate); the fax formats of some office scanners (CCITT, JBIG2) and
 * JPEG 2000 are refused, and so is a file locked with a password, each with a reason the window puts in a sentence.
 */

/** Why a PDF is not read: locked with a password, a picture stored in a way that is not read, nothing on the page, or no readable PDF. */
export type PdfProblem = "locked" | "format" | "empty" | "broken";
export class PdfPictureError extends Error {
  constructor(readonly problem: PdfProblem) {
    super(`The PDF could not be read (${problem})`);
    this.name = "PdfPictureError";
  }
}

class PdfName { constructor(readonly name: string) {} }
class PdfRef { constructor(readonly id: number) {} }
class PdfWord { constructor(readonly word: string) {} }
class PdfString { constructor(readonly bytes: Uint8Array) {} }
type PdfDict = Map<string, PdfValue>;
type PdfStream = { dict: PdfDict; start: number; end: number; source: Uint8Array };
type PdfValue = null | boolean | number | PdfName | PdfRef | PdfWord | PdfString | PdfValue[] | PdfDict;
type Matrix = [number, number, number, number, number, number];

/** The most bytes one packed part may unpack to, and the most steps a page may take: a damaged file ends there. */
const MAX_UNPACKED = 200 * 1024 * 1024;
const MAX_STEPS = 3_000_000;
const MAX_PICTURE_PIXELS = 120_000_000;
const MAX_DEPTH = 12;

const SPACE = /[\0\t\n\f\r ]/;
const DELIMITER = /[()<>[\]{}/%]/;

/** Reads PDF values one after the other out of a text with one character to the byte. */
class PdfReader {
  constructor(readonly text: string, readonly bytes: Uint8Array, public at = 0) {}

  skipSpace() {
    for (; this.at < this.text.length; this.at += 1) {
      const character = this.text[this.at];
      if (character === "%") {
        while (this.at < this.text.length && this.text[this.at] !== "\n" && this.text[this.at] !== "\r") this.at += 1;
      } else if (!SPACE.test(character)) return;
    }
  }

  /** The next value, or undefined at the end; a closing bracket comes as a word. */
  next(depth = 0): PdfValue | undefined {
    this.skipSpace();
    if (this.at >= this.text.length) return undefined;
    if (depth > 60) throw new PdfPictureError("broken");
    const character = this.text[this.at];
    if (character === "/") {
      this.at += 1;
      return new PdfName(this.plain().replace(/#([0-9a-f]{2})/gi, (_, code: string) => String.fromCharCode(parseInt(code, 16))));
    }
    if (character === "(") return this.string();
    if (character === "[") {
      this.at += 1;
      const list: PdfValue[] = [];
      for (;;) {
        const value = this.next(depth + 1);
        if (value === undefined || (value instanceof PdfWord && value.word === "]")) return joinedRefs(list);
        list.push(value);
      }
    }
    if (character === "<") {
      if (this.text[this.at + 1] !== "<") return this.hexString();
      this.at += 2;
      const list: PdfValue[] = [];
      for (;;) {
        const value = this.next(depth + 1);
        if (value === undefined || (value instanceof PdfWord && value.word === ">>")) break;
        list.push(value);
      }
      const pairs = joinedRefs(list);
      const dict: PdfDict = new Map();
      for (let index = 0; index + 1 < pairs.length; index += 2) {
        const key = pairs[index];
        if (key instanceof PdfName) dict.set(key.name, pairs[index + 1]);
      }
      return dict;
    }
    if (character === ">" && this.text[this.at + 1] === ">") {
      this.at += 2;
      return new PdfWord(">>");
    }
    if (DELIMITER.test(character)) {
      this.at += 1;
      return new PdfWord(character);
    }
    const word = this.plain();
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(word)) return Number(word);
    return word === "true" ? true : word === "false" ? false : word === "null" ? null : new PdfWord(word);
  }

  private plain() {
    const start = this.at;
    while (this.at < this.text.length && !SPACE.test(this.text[this.at]) && !DELIMITER.test(this.text[this.at])) this.at += 1;
    return this.text.slice(start, this.at);
  }

  private string() {
    const out: number[] = [];
    let open = 1;
    this.at += 1;
    for (; this.at < this.text.length; this.at += 1) {
      const character = this.text[this.at];
      if (character === "\\") {
        const octal = /^[0-7]{1,3}/.exec(this.text.slice(this.at + 1, this.at + 4));
        if (octal) {
          out.push(parseInt(octal[0], 8) & 255);
          this.at += octal[0].length;
          continue;
        }
        this.at += 1;
        const escaped = this.text[this.at];
        // A line broken with a backslash goes on in the next one.
        if (escaped === "\r" && this.text[this.at + 1] === "\n") this.at += 1;
        else if (escaped !== "\n" && escaped !== "\r") out.push({ n: 10, r: 13, t: 9, b: 8, f: 12 }[escaped] ?? this.bytes[this.at] ?? 0);
        continue;
      }
      if (character === "(") open += 1;
      if (character === ")" && --open === 0) {
        this.at += 1;
        break;
      }
      out.push(this.bytes[this.at]);
    }
    return new PdfString(Uint8Array.from(out));
  }

  private hexString() {
    const end = this.text.indexOf(">", this.at);
    const digits = this.text.slice(this.at + 1, end < 0 ? undefined : end).replace(/[^0-9a-f]/gi, "");
    this.at = end < 0 ? this.text.length : end + 1;
    const out = new Uint8Array(Math.ceil(digits.length / 2));
    for (let index = 0; index < out.length; index += 1) out[index] = parseInt(digits.slice(index * 2, index * 2 + 2).padEnd(2, "0"), 16);
    return new PdfString(out);
  }
}

/** `12 0 R` is three values to the reader and one reference to the file. */
function joinedRefs(list: PdfValue[]) {
  const out: PdfValue[] = [];
  list.forEach((value) => {
    if (value instanceof PdfWord && value.word === "R" && typeof out[out.length - 1] === "number" && typeof out[out.length - 2] === "number") {
      out.pop();
      out.push(new PdfRef(out.pop() as number));
    } else out.push(value);
  });
  return out;
}

const latin = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);

function unpacked(data: Uint8Array) {
  const chunks: Uint8Array[] = [];
  let size = 0;
  const unzlib = new Unzlib((chunk) => {
    size += chunk.length;
    if (size > MAX_UNPACKED) throw new PdfPictureError("broken");
    chunks.push(chunk);
  });
  const step = 65536;
  try {
    for (let at = 0; at < data.length; at += step) unzlib.push(data.subarray(at, at + step), at + step >= data.length);
  } catch (error) {
    // The end of a packed part is often a little off; what was unpacked up to there is whole.
    if (error instanceof PdfPictureError || !size) throw error instanceof PdfPictureError ? error : new PdfPictureError("broken");
  }
  const out = new Uint8Array(size);
  let at = 0;
  chunks.forEach((chunk) => { out.set(chunk, at); at += chunk.length; });
  return out;
}

function fromAscii85(data: Uint8Array) {
  const out: number[] = [];
  let group: number[] = [];
  const flush = (count: number) => {
    let value = 0;
    for (let index = 0; index < 5; index += 1) value = value * 85 + (group[index] ?? 84);
    for (let index = 0; index < count; index += 1) out.push(Math.floor(value / 256 ** (3 - index)) & 255);
    group = [];
  };
  for (const code of data) {
    if (code === 126) break;
    if (out.length > MAX_UNPACKED) throw new PdfPictureError("broken");
    if (code === 122 && !group.length) out.push(0, 0, 0, 0);
    if (code < 33 || code > 117) continue;
    group.push(code - 33);
    if (group.length === 5) flush(4);
  }
  if (group.length > 1) flush(group.length - 1);
  return Uint8Array.from(out);
}

/** Takes back the prediction packed rows are stored with: the TIFF one (2) or the PNG ones (from 10). */
function withoutPrediction(data: Uint8Array, predictor: number, colors: number, bits: number, columns: number) {
  if (predictor < 2) return data;
  if (!(colors > 0 && bits > 0 && columns > 0)) throw new PdfPictureError("broken");
  const pixel = Math.max(1, (colors * bits) >> 3);
  const row = Math.ceil((colors * bits * columns) / 8);
  // A row longer than anything unpacked here is a damaged file's, and would ask for more memory than there is.
  if (!(row > 0) || row > MAX_UNPACKED) throw new PdfPictureError("broken");
  if (predictor === 2) {
    if (bits !== 8) throw new PdfPictureError("format");
    const out = data.slice();
    for (let start = 0; start < out.length; start += row) for (let at = pixel; at < row && start + at < out.length; at += 1) out[start + at] += out[start + at - pixel];
    return out;
  }
  const rows = Math.ceil(data.length / (row + 1));
  if (rows * row > MAX_UNPACKED || (data.length > 0 && rows * row > data.length * 2)) throw new PdfPictureError("broken");
  const out = new Uint8Array(rows * row);
  for (let line = 0; line < rows; line += 1) {
    const from = line * (row + 1);
    const to = line * row;
    const kind = data[from];
    for (let at = 0; at < row; at += 1) {
      const value = data[from + 1 + at] ?? 0;
      const left = at >= pixel ? out[to + at - pixel] : 0;
      const up = line ? out[to + at - row] : 0;
      const corner = line && at >= pixel ? out[to + at - row - pixel] : 0;
      let guess = 0;
      if (kind === 1) guess = left;
      else if (kind === 2) guess = up;
      else if (kind === 3) guess = (left + up) >> 1;
      else if (kind === 4) {
        const p = left + up - corner;
        const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      out[to + at] = value + guess;
    }
  }
  return out;
}

/** The objects of a PDF by their numbers, read through from the start: a damaged or missing table of contents does not matter. */
class PdfFile {
  private readonly values = new Map<number, PdfValue>();
  private readonly streams = new Map<number, PdfStream>();
  private root: PdfValue | undefined;

  constructor(bytes: Uint8Array) {
    const text = latin(bytes);
    if (!text.slice(0, 1024).includes("%PDF-")) throw new PdfPictureError("broken");
    const reader = new PdfReader(text, bytes);
    const marks = /(?:^|[^\d])(\d{1,10})[\0\t\n\f\r ]+\d{1,5}[\0\t\n\f\r ]+obj(?![a-z])|\btrailer\b/g;
    for (let mark = marks.exec(text); mark; mark = marks.exec(text)) {
      reader.at = marks.lastIndex;
      const value = reader.next();
      if (value === undefined) break;
      if (mark[1] === undefined) {
        if (value instanceof Map) this.trailer(value);
      } else {
        const id = Number(mark[1]);
        this.values.set(id, value);
        this.streams.delete(id);
        reader.skipSpace();
        if (value instanceof Map && text.startsWith("stream", reader.at)) {
          const start = reader.at + 6 + (text.startsWith("\r\n", reader.at + 6) ? 2 : 1);
          const stated = value.get("Length");
          let end = typeof stated === "number" ? start + stated : -1;
          if (end < start || !/^[\0\t\n\f\r ]*endstream/.test(text.slice(end, end + 20))) {
            end = text.indexOf("endstream", start);
            if (end < 0) end = bytes.length;
          }
          const stream = { dict: value, start, end, source: bytes };
          this.streams.set(id, stream);
          reader.at = end;
          const type = value.get("Type");
          if (type instanceof PdfName && type.name === "XRef") this.trailer(value);
          // Read at once, so a later version of an object, further down the file, takes its place.
          if (type instanceof PdfName && type.name === "ObjStm") this.packedObjects(stream);
        }
      }
      marks.lastIndex = Math.max(marks.lastIndex, reader.at);
    }
  }

  private trailer(dict: PdfDict) {
    if (dict.get("Encrypt")) throw new PdfPictureError("locked");
    if (dict.get("Root")) this.root = dict.get("Root");
  }

  private packedObjects(stream: PdfStream) {
    let data: Uint8Array;
    try {
      data = this.data(stream).data;
    } catch (error) {
      // In a locked file these are scrambled; what locks it is said further down.
      if (error instanceof PdfPictureError && error.problem === "broken") return;
      throw error;
    }
    const reader = new PdfReader(latin(data), data);
    const count = this.number(stream.dict.get("N"));
    const first = this.number(stream.dict.get("First"));
    const places: Array<[number, number]> = [];
    for (let index = 0; index < count; index += 1) {
      const id = reader.next();
      const offset = reader.next();
      if (typeof id !== "number" || typeof offset !== "number") break;
      places.push([id, offset]);
    }
    places.forEach(([id, offset]) => {
      // A place outside the data is a damaged file's; before its start the reader would count up to it step by step.
      if (!(first + offset >= 0 && first + offset < data.length)) return;
      reader.at = first + offset;
      const value = reader.next();
      if (value === undefined) return;
      this.values.set(id, value);
      this.streams.delete(id);
    });
  }

  get(value: PdfValue | undefined): PdfValue | undefined {
    for (let step = 0; value instanceof PdfRef && step < 20; step += 1) value = this.values.get(value.id);
    return value;
  }
  dict(value: PdfValue | undefined): PdfDict {
    const found = this.get(value);
    return found instanceof Map ? found : new Map();
  }
  list(value: PdfValue | undefined): PdfValue[] {
    const found = this.get(value);
    return Array.isArray(found) ? found : [];
  }
  number(value: PdfValue | undefined, fallback = 0): number {
    const found = this.get(value);
    return typeof found === "number" && Number.isFinite(found) ? found : fallback;
  }
  name(value: PdfValue | undefined): string {
    const found = this.get(value);
    return found instanceof PdfName ? found.name : "";
  }
  numbers(value: PdfValue | undefined): number[] {
    return this.list(value).map((entry) => this.number(entry, NaN));
  }
  stream(value: PdfValue | undefined): PdfStream | null {
    for (let step = 0; value instanceof PdfRef && step < 20; step += 1) {
      const stream = this.streams.get(value.id);
      if (stream) return stream;
      value = this.values.get(value.id);
    }
    return null;
  }

  /** A stream's data unpacked; `jpeg` where it is a JPEG picture, which the browser unpacks. */
  data(stream: PdfStream): { data: Uint8Array; jpeg: boolean } {
    let data = stream.source.subarray(stream.start, stream.end);
    const filter = this.get(stream.dict.get("Filter"));
    const filters = (Array.isArray(filter) ? filter : filter ? [filter] : []).map((entry) => this.name(entry));
    const parameters = this.get(stream.dict.get("DecodeParms"));
    for (const [index, name] of filters.entries()) {
      if (name === "FlateDecode" || name === "Fl") {
        const own = this.dict(Array.isArray(parameters) ? parameters[index] : parameters);
        data = withoutPrediction(unpacked(data), this.number(own.get("Predictor"), 1), this.number(own.get("Colors"), 1), this.number(own.get("BitsPerComponent"), 8), this.number(own.get("Columns"), 1));
      } else if (name === "ASCII85Decode" || name === "A85") data = fromAscii85(data);
      else if (name === "DCTDecode" || name === "DCT") return { data, jpeg: true };
      else throw new PdfPictureError("format");
    }
    return { data, jpeg: false };
  }

  /** The first page, with what it takes over from the page tree above it. */
  firstPage(): PdfDict {
    const visited = new Set<PdfDict>();
    const find = (node: PdfDict, inherited: PdfDict, depth: number): PdfDict | null => {
      if (depth >= 50 || !node.size || visited.has(node)) return null;
      visited.add(node);
      const next = new Map(inherited);
      for (const key of ["Resources", "MediaBox", "CropBox", "Rotate"]) if (node.has(key)) next.set(key, node.get(key)!);
      if (!node.has("Kids")) return new Map([...next, ...node]);
      for (const kid of this.list(node.get("Kids"))) {
        const found = find(this.dict(kid), next, depth + 1);
        if (found) return found;
      }
      return null;
    };
    const rootPages = this.dict(this.dict(this.root).get("Pages"));
    const first = find(rootPages, new Map(), 0);
    if (first) return first;
    for (const value of this.values.values()) if (value instanceof Map && this.name(value.get("Type")) === "Page") return value;
    throw new PdfPictureError("broken");
  }
}

/** What the page is drawn on: the part of a canvas' context that is used. */
export type PdfCanvas = Pick<CanvasRenderingContext2D, "save" | "restore" | "transform" | "beginPath" | "moveTo" | "lineTo" | "bezierCurveTo" | "closePath" | "fill" | "stroke" | "clip" | "drawImage" | "fillStyle" | "strokeStyle" | "lineWidth">;
type PlainPdfImage = { jpeg: Uint8Array } | { width: number; height: number; data: Uint8ClampedArray };
/**
 * What hides part of a picture, laid over the whole of it whatever its own size: on black, white where it shows and
 * grey where it is see-through. `decode` remaps a JPEG mask's 0..1 values; `matte` is the pre-blended colour in 0..255 RGB.
 */
export type PdfImageMask = PlainPdfImage & { decode?: [number, number]; matte?: [number, number, number] };
/**
 * A picture of the page as it is handed on to be drawn: a JPEG file, or its pixels. `mask` is laid over the whole picture,
 * whatever its own size: on black, it is white where the picture shows and grey where it is see-through.
 */
export type PdfImage = PlainPdfImage & { mask?: PdfImageMask };

const times = (a: Matrix, b: Matrix): Matrix => [
  a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5],
];
const areaOf = (matrix: Matrix) => Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2]);

/** A colour of one (grey), three (RGB) or four (CMYK) parts from 0 to 1, as 0 to 255. */
function rgbOf(parts: readonly number[]): [number, number, number] {
  const byte = (value: number) => Math.round(255 * Math.min(1, Math.max(0, value || 0)));
  if (parts.length >= 4) return [0, 1, 2].map((index) => byte((1 - parts[index]) * (1 - parts[3]))) as [number, number, number];
  if (parts.length === 3) return [byte(parts[0]), byte(parts[1]), byte(parts[2])];
  // No number, as for a pattern, is drawn dark: what is there must show.
  const grey = byte(parts[0] ?? 0);
  return [grey, grey, grey];
}

function colourParts(file: PdfFile, space: PdfValue | undefined): number {
  const found = file.get(space);
  const list = Array.isArray(found) ? found : [];
  const name = list.length ? file.name(list[0]) : file.name(found);
  if (name === "DeviceRGB" || name === "RGB" || name === "CalRGB" || name === "Lab") return 3;
  if (name === "DeviceCMYK" || name === "CMYK") return 4;
  if (name === "ICCBased") {
    const n = file.number(file.stream(list[1])?.dict.get("N"), 3);
    if (n !== 1 && n !== 3 && n !== 4) throw new PdfPictureError("format");
    return n;
  }
  if (name === "DeviceGray" || name === "G" || name === "CalGray" || name === "") return 1;
  // Inks of their own (Separation, DeviceN) would need their recipe worked out.
  throw new PdfPictureError("format");
}

function decodeRange(file: PdfFile, dict: PdfDict): [number, number] | undefined {
  const decode = file.numbers(dict.get("Decode"));
  if (decode.length < 2 || !Number.isFinite(decode[0]) || !Number.isFinite(decode[1])) return undefined;
  return [decode[0], decode[1]];
}

function matteRgb(file: PdfFile, dict: PdfDict): [number, number, number] | undefined {
  const matte = file.numbers(dict.get("Matte"));
  if (!matte.length || !matte.every(Number.isFinite)) return undefined;
  return rgbOf(matte);
}

/** The pixels of a picture that is no JPEG; a stencil (`ink`) is drawn in the colour of the page's areas. */
function pixelsOf(file: PdfFile, stream: PdfStream, data: Uint8Array, ink: [number, number, number], allowSoftMask = true) {
  const { dict } = stream;
  const width = file.number(dict.get("Width"));
  const height = file.number(dict.get("Height"));
  if (!(Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0) || width * height > MAX_PICTURE_PIXELS) throw new PdfPictureError("broken");
  const stencil = file.get(dict.get("ImageMask")) === true;
  const bits = stencil ? 1 : file.number(dict.get("BitsPerComponent"), 8);
  if (![1, 2, 4, 8, 16].includes(bits)) throw new PdfPictureError("format");
  const space = file.list(dict.get("ColorSpace"));
  const palette = !stencil && ["Indexed", "I"].includes(file.name(space[0]));
  const parts = stencil || palette ? 1 : colourParts(file, dict.get("ColorSpace"));
  const table = palette ? file.get(space[3]) : null;
  const colours = palette ? (table instanceof PdfString ? table.bytes : file.stream(space[3]) ? file.data(file.stream(space[3])!).data : new Uint8Array()) : new Uint8Array();
  const colourSize = palette ? colourParts(file, space[1]) : 1;
  const decode = file.numbers(dict.get("Decode"));
  const turned = decode.length >= 2 && decode[0] > decode[1];
  const row = Math.ceil((width * parts * bits) / 8);
  // The end of a picture may be missing and is left out; one that is mostly missing is a damaged file's.
  if (data.length * 2 < row * height) throw new PdfPictureError("broken");
  const rows = Math.min(height, Math.ceil(data.length / row));
  const most = 2 ** Math.min(bits, 8) - 1;
  const out = new Uint8ClampedArray(width * height * 4);
  const sample = new Array<number>(parts).fill(0);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < width; x += 1) {
      for (let part = 0; part < parts; part += 1) {
        const index = x * parts + part;
        // Of 16 bits the upper eight say enough.
        const value = bits === 8 ? data[y * row + index] : bits === 16 ? data[y * row + index * 2] : (data[y * row + ((index * bits) >> 3)] >> (8 - bits - ((index * bits) & 7))) & most;
        sample[part] = value ?? 0;
      }
      const at = (y * width + x) * 4;
      if (stencil) {
        out.set(ink, at);
        out[at + 3] = (sample[0] === 0) !== turned ? 255 : 0;
        continue;
      }
      const colour = palette
        ? rgbOf(Array.from({ length: colourSize }, (_, part) => (colours[sample[0] * colourSize + part] ?? 0) / 255))
        : rgbOf(sample.map((value, part) => {
          const normalized = value / most;
          if (decode.length >= parts * 2 && Number.isFinite(decode[part * 2]) && Number.isFinite(decode[part * 2 + 1])) {
            return decode[part * 2] + normalized * (decode[part * 2 + 1] - decode[part * 2]);
          }
          return turned ? 1 - normalized : normalized;
        }));
      out.set(colour, at);
      out[at + 3] = 255;
    }
  }
  // How see-through it is, as a picture with a clear background brings along (not on a stencil or another mask).
  const mask = allowSoftMask && !stencil ? file.stream(dict.get("SMask")) : null;
  if (mask && file.number(mask.dict.get("Width")) === width && file.number(mask.dict.get("Height")) === height) {
    try {
      const { data: alpha, jpeg } = file.data(mask);
      if (!jpeg) {
        const maskBits = file.number(mask.dict.get("BitsPerComponent"), 8);
        if ([1, 2, 4, 8, 16].includes(maskBits)) {
          const maskRow = Math.ceil((width * maskBits) / 8);
          const maskMost = 2 ** Math.min(maskBits, 8) - 1;
          const maskRange = decodeRange(file, mask.dict);
          const maskMatte = matteRgb(file, mask.dict);
          const maskRows = Math.min(height, Math.ceil(alpha.length / maskRow));
          for (let y = 0; y < maskRows; y += 1) {
            for (let x = 0; x < width; x += 1) {
              const raw = maskBits === 8 ? alpha[y * maskRow + x] : maskBits === 16 ? alpha[y * maskRow + x * 2] : (alpha[y * maskRow + ((x * maskBits) >> 3)] >> (8 - maskBits - ((x * maskBits) & 7))) & maskMost;
              const v = raw === undefined ? 1 : maskRange ? maskRange[0] + (raw / maskMost) * (maskRange[1] - maskRange[0]) : raw / maskMost;
              const a = Math.round(255 * Math.min(1, Math.max(0, v)));
              const px = (y * width + x) * 4;
              out[px + 3] = a;
              if (maskMatte && a > 0) {
                for (let c = 0; c < 3; c += 1) out[px + c] = Math.round(maskMatte[c] + ((out[px + c] - maskMatte[c]) * 255) / a);
              }
            }
          }
        }
      }
    } catch (error) {
      if (!(error instanceof PdfPictureError)) throw error;
    }
  }
  return { width, height, data: out };
}

/** What hides a part of a picture, as a photo with its background taken away has it, unless pixelsOf has worked it in. */
function maskOf(file: PdfFile, { dict }: PdfStream, jpeg: boolean): PdfImageMask | undefined {
  if (file.get(dict.get("ImageMask")) === true) return undefined;
  const soft = file.stream(dict.get("SMask"));
  const mask = soft ?? file.stream(dict.get("Mask"));
  if (!mask) return undefined;
  const same = ["Width", "Height"].every((key) => file.number(mask.dict.get(key)) === file.number(dict.get(key)));
  try {
    const own = file.data(mask);
    if (soft && !jpeg && !own.jpeg && same) return undefined;
    const matte = soft ? matteRgb(file, mask.dict) : undefined;
    if (own.jpeg) {
      const range = decodeRange(file, mask.dict);
      const decode = range && (range[0] !== 0 || range[1] !== 1) ? range : undefined;
      return { jpeg: own.data, ...(decode ? { decode } : {}), ...(matte ? { matte } : {}) };
    }
    return { ...pixelsOf(file, mask, own.data, [255, 255, 255], false), ...(matte ? { matte } : {}) };
  } catch (error) {
    if (error instanceof PdfPictureError) return undefined;
    throw error;
  }
}

/** The size of a PDF's first page in mm, and how it is drawn. */
export type PdfPage = {
  width: number;
  height: number;
  /**
   * Draws the page, `scale` pixels to the millimetre, on a canvas already white; `load` makes a picture one that can be drawn.
   * Gives how much of the page its pictures cover, 0 to 1: a scan covers all of it.
   */
  draw: (canvas: PdfCanvas, scale: number, load: (image: PdfImage) => Promise<CanvasImageSource>) => Promise<{ pictures: number }>;
};

/** The first page of a PDF; throws a PdfPictureError when it is none that is read here. */
export function readPdfPage(bytes: Uint8Array): PdfPage {
  const file = new PdfFile(bytes);
  const page = file.firstPage();
  const boxOf = (key: string) => {
    const box = file.numbers(page.get(key));
    if (box.length !== 4 || !box.every(Number.isFinite)) return null;
    return { left: Math.min(box[0], box[2]), bottom: Math.min(box[1], box[3]), right: Math.max(box[0], box[2]), top: Math.max(box[1], box[3]) };
  };
  const media = boxOf("MediaBox") ?? { left: 0, bottom: 0, right: 612, top: 792 };
  const crop = boxOf("CropBox") ?? media;
  const box = { left: Math.max(media.left, crop.left), bottom: Math.max(media.bottom, crop.bottom), right: Math.min(media.right, crop.right), top: Math.min(media.top, crop.top) };
  const userUnit = page.has("UserUnit") ? file.number(page.get("UserUnit"), 0) : 1;
  if (!(userUnit > 0)) throw new PdfPictureError("broken");
  const mm = (25.4 / 72) * userUnit;
  const across = (box.right - box.left) * mm;
  const up = (box.top - box.bottom) * mm;
  if (!(across >= 1 && up >= 1) || across > 10000 || up > 10000) throw new PdfPictureError("broken");
  const turn = ((Math.round(file.number(page.get("Rotate")) / 90) % 4) + 4) % 4;
  // The page's points, counted from the left bottom corner upwards, onto millimetres from the left top corner downwards.
  const upright: Matrix = [mm, 0, 0, -mm, -box.left * mm, box.top * mm];
  const turns: Matrix[] = [[1, 0, 0, 1, 0, 0], [0, 1, -1, 0, up, 0], [-1, 0, 0, -1, across, up], [0, -1, 1, 0, 0, across]];
  const base = times(upright, turns[turn]);

  const draw: PdfPage["draw"] = async (canvas, scale, load) => {
    let steps = 0;
    let drawn = 0;
    let covered = 0;
    let skippedInline = false;
    const loaded = new Map<PdfStream, Map<string, CanvasImageSource>>();
    type State = { matrix: Matrix; fill: [number, number, number]; line: [number, number, number]; width: number };
    const run = async (content: Uint8Array, resources: PdfDict, start: State, depth: number) => {
      const reader = new PdfReader(latin(content), content);
      let state = start;
      const kept: State[] = [];
      let values: PdfValue[] = [];
      let clip: CanvasFillRule | null = null;
      let point = { x: 0, y: 0 };
      // Whether every line begun so far was closed: such an outline is drawn filled, as the tool it goes round.
      let closed = true;
      let open = false;
      const css = (colour: [number, number, number]) => `rgb(${colour.join(",")})`;
      const concat = (matrix: Matrix) => {
        state = { ...state, matrix: times(matrix, state.matrix) };
        canvas.transform(...matrix);
      };
      const paint = (fill: CanvasFillRule | null, line: boolean) => {
        const area = fill ?? (line && closed && !open ? "nonzero" : null);
        if (area) {
          canvas.fillStyle = css(fill ? state.fill : state.line);
          canvas.fill(area);
        }
        if (line) {
          const unit = Math.sqrt(areaOf(state.matrix)) || 1;
          canvas.strokeStyle = css(state.line);
          // A hairline is as wide as a pixel, or it would hardly show.
          canvas.lineWidth = Math.max(state.width, 1.5 / unit);
          canvas.stroke();
        }
        if (area || line) drawn += 1;
        if (clip) canvas.clip(clip);
        clip = null;
        closed = true;
        open = false;
        canvas.beginPath();
      };
      canvas.save();
      canvas.beginPath();
      for (;;) {
        const value = reader.next();
        if (value === undefined) break;
        if ((steps += 1) > MAX_STEPS) throw new PdfPictureError("broken");
        if (!(value instanceof PdfWord)) {
          values.push(value);
          continue;
        }
        const n = values.map((entry) => (typeof entry === "number" ? entry : 0));
        switch (value.word) {
          case "q": kept.push(state); canvas.save(); break;
          case "Q": if (kept.length) { state = kept.pop()!; canvas.restore(); } break;
          case "cm": if (n.length >= 6) concat(n.slice(0, 6) as Matrix); break;
          case "w": state = { ...state, width: n[0] ?? 1 }; break;
          case "g": case "rg": case "k": state = { ...state, fill: rgbOf(n) }; break;
          case "G": case "RG": case "K": state = { ...state, line: rgbOf(n) }; break;
          case "cs": state = { ...state, fill: [0, 0, 0] }; break;
          case "CS": state = { ...state, line: [0, 0, 0] }; break;
          case "sc": case "scn": state = { ...state, fill: rgbOf(values.filter((entry) => typeof entry === "number") as number[]) }; break;
          case "SC": case "SCN": state = { ...state, line: rgbOf(values.filter((entry) => typeof entry === "number") as number[]) }; break;
          case "m":
            if (open) closed = false;
            point = { x: n[0] ?? 0, y: n[1] ?? 0 };
            canvas.moveTo(point.x, point.y);
            break;
          case "l": point = { x: n[0] ?? 0, y: n[1] ?? 0 }; canvas.lineTo(point.x, point.y); open = true; break;
          case "c": case "v": case "y": {
            const c = value.word === "v" ? [point.x, point.y, ...n] : value.word === "y" ? [n[0], n[1], n[2], n[3], n[2], n[3]] : n;
            canvas.bezierCurveTo(c[0] ?? 0, c[1] ?? 0, c[2] ?? 0, c[3] ?? 0, c[4] ?? 0, c[5] ?? 0);
            point = { x: c[4] ?? 0, y: c[5] ?? 0 };
            open = true;
            break;
          }
          case "h": canvas.closePath(); open = false; break;
          case "re": {
            if (open) closed = false;
            open = false;
            const [x = 0, y = 0, w = 0, h = 0] = n;
            canvas.moveTo(x, y); canvas.lineTo(x + w, y); canvas.lineTo(x + w, y + h); canvas.lineTo(x, y + h); canvas.closePath();
            break;
          }
          case "W": clip = "nonzero"; break;
          case "W*": clip = "evenodd"; break;
          case "n": paint(null, false); break;
          case "f": case "F": paint("nonzero", false); break;
          case "f*": paint("evenodd", false); break;
          case "S": paint(null, true); break;
          case "s": canvas.closePath(); open = false; paint(null, true); break;
          case "B": paint("nonzero", true); break;
          case "B*": paint("evenodd", true); break;
          case "b": canvas.closePath(); open = false; paint("nonzero", true); break;
          case "b*": canvas.closePath(); open = false; paint("evenodd", true); break;
          case "ID": {
            // A small picture written into the page itself is passed over.
            skippedInline = true;
            const end = /[\0\t\n\f\r ]EI(?=[\0\t\n\f\r ]|$)/g;
            end.lastIndex = reader.at;
            reader.at = end.exec(reader.text) ? end.lastIndex : reader.text.length;
            break;
          }
          case "Do": {
            const name = values[0];
            const stream = name instanceof PdfName ? file.stream(file.dict(resources.get("XObject")).get(name.name)) : null;
            if (!stream) break;
            const kind = file.name(stream.dict.get("Subtype"));
            if (kind === "Form" && depth < MAX_DEPTH) {
              const matrix = file.numbers(stream.dict.get("Matrix"));
              const own = (matrix.length === 6 && matrix.every(Number.isFinite) ? matrix : [1, 0, 0, 1, 0, 0]) as Matrix;
              const inner = stream.dict.has("Resources") ? file.dict(stream.dict.get("Resources")) : resources;
              canvas.save();
              canvas.transform(...own);
              await run(file.data(stream).data, inner, { ...state, matrix: times(own, state.matrix) }, depth + 1);
              canvas.restore();
              canvas.beginPath();
            } else if (kind === "Image") {
              const stencil = file.get(stream.dict.get("ImageMask")) === true;
              const key = stencil ? state.fill.join(",") : "";
              let byFill = loaded.get(stream);
              let picture = byFill?.get(key);
              if (!picture) {
                const { data, jpeg } = file.data(stream);
                const mask = maskOf(file, stream, jpeg);
                picture = await load({ ...(jpeg ? { jpeg: data } : pixelsOf(file, stream, data, state.fill)), ...(mask ? { mask } : {}) });
                if (!byFill) {
                  byFill = new Map();
                  loaded.set(stream, byFill);
                }
                byFill.set(key, picture);
              }
              canvas.save();
              // A picture fills the square from 0 to 1, its first row at the top.
              canvas.transform(1, 0, 0, -1, 0, 1);
              canvas.drawImage(picture, 0, 0, 1, 1);
              canvas.restore();
              drawn += 1;
              covered += areaOf(state.matrix);
            }
            break;
          }
        }
        values = [];
      }
      for (; kept.length; kept.pop()) canvas.restore();
      canvas.restore();
    };
    const contents = file.get(page.get("Contents"));
    const parts: Uint8Array[] = [];
    let total = 0;
    for (const entry of Array.isArray(contents) ? contents : [page.get("Contents")]) {
      const stream = file.stream(entry);
      if (!stream) continue;
      const part = file.data(stream).data;
      total += part.length + 1;
      if (total > MAX_UNPACKED) throw new PdfPictureError("broken");
      parts.push(part);
    }
    // The parts are one text, cut anywhere between two words.
    const content = new Uint8Array(total).fill(10);
    let at = 0;
    parts.forEach((part) => { content.set(part, at); at += part.length + 1; });
    const whole = times(base, [scale, 0, 0, scale, 0, 0]);
    canvas.save();
    canvas.transform(...whole);
    await run(content, file.dict(page.get("Resources")), { matrix: whole, fill: [0, 0, 0], line: [0, 0, 0], width: 1 }, 0);
    canvas.restore();
    if (!drawn) throw new PdfPictureError(skippedInline ? "format" : "empty");
    return { pictures: Math.min(1, covered / (across * up * scale * scale)) };
  };
  return { width: turn % 2 ? up : across, height: turn % 2 ? across : up, draw };
}

/** Whether a file is a PDF, by its type or its name. */
export function isPdfFile(file: { name: string; type?: string }) {
  return /^application\/(?:x-)?pdf$/i.test(file.type ?? "") || /\.pdf$/i.test(file.name);
}
