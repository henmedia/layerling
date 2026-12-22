import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import * as brailleMod from "@/lib/braille";
import * as liblouisMod from "@/lib/brailleLiblouis";
import {
  LIBLOUIS_UEB_TABLES,
  liblouisAssetUrls,
  loadLiblouis,
  translateBrailleGrade2,
  translateLiblouisBuffer,
} from "@/lib/brailleLiblouis";

describe("Audit gp31-07: brailleLiblouis fixes & dead exports", () => {
  it("does not merge surrounding words across skipped characters in Grade 2", async () => {
    await loadLiblouis();

    // Wordsigns and shortforms must keep their contractions when separated by a skipped emoji or 8-dot pattern.
    const butThe = await translateBrailleGrade2("but😀the");
    expect(butThe.skipped).toEqual(["😀"]);
    expect(butThe.cells).toBe("\u2803\u282E"); // ⠃⠮, not ⠃⠥⠞⠮ ("butthe")

    const necKnow = await translateBrailleGrade2("necessary😀knowledge");
    expect(necKnow.skipped).toEqual(["😀"]);
    expect(necKnow.cells).toBe("\u281D\u2811\u2809\u2805"); // ⠝⠑⠉⠅ (4 cells), not 14-cell merged word

    const canYou = await translateBrailleGrade2("can\u2840you");
    expect(canYou.skipped).toEqual(["\u2840"]);
    expect(canYou.cells).toBe("\u2809\u283D"); // ⠉⠽, not ⠉⠁⠝⠽⠳ ("canyou")

    const nums = await translateBrailleGrade2("12😀34");
    expect(nums.skipped).toEqual(["😀"]);
    expect(nums.cells).toBe("\u283C\u2801\u2803\u283C\u2809\u2819"); // ⠼⠁⠃⠼⠉⠙, not ⠼⠁⠃⠉⠙ ("1234")

    const caps = await translateBrailleGrade2("STOP😀NOW");
    expect(caps.skipped).toEqual(["😀"]);
    expect(caps.cells).toBe("\u2820\u2820\u280C\u2815\u280F\u2820\u2820\u281D\u282A"); // two capitalised words

    // Valid inputs without skipped chars remain unchanged.
    expect((await translateBrailleGrade2("but")).cells).toBe("\u2803");
    expect((await translateBrailleGrade2("necessary")).cells).toBe("\u281D\u2811\u2809");
    expect((await translateBrailleGrade2("Hello, world!")).cells).toBe("\u2820\u2813\u2811\u2807\u2807\u2815\u2802\u2800\u2838\u283A\u2816");
  });

  it("retries when liblouis truncates output (ok=1, consumed<inLen) and rejects ok=0 even when outLen<outCap", async () => {
    const baseDir = resolve(process.cwd(), "apps", "web", "public", "liblouis");
    const mod = await import(pathToFileURL(join(baseDir, "liblouis.js")).href);
    const lou = await mod.default({ locateFile: (file: string) => join(baseDir, file) });
    lou.FS.mkdir("/tables");
    for (const name of LIBLOUIS_UEB_TABLES) {
      const buf = await readFile(join(baseDir, "tables", name));
      lou.FS.writeFile(`/tables/${name}`, new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength));
    }
    const tableBytes = new TextEncoder().encode("/tables/en-ueb-g2.ctb\0");
    const tablePtr = lou._malloc(tableBytes.length);
    for (let i = 0; i < tableBytes.length; i += 1) lou.setValue(tablePtr + i, tableBytes[i], "i8");

    const sentence = "Hello world, this is a longer sentence!";
    const full = translateLiblouisBuffer(lou, tablePtr, sentence, 256);
    expect(full.length).toBe(29);

    // Starting with a tiny initialOutCap=4 forces liblouis to return ok=1 with consumed<inLen (and outLen<outCap at cap=16);
    // translateLiblouisBuffer must double outCap until all 39 input chars are consumed.
    const retried = translateLiblouisBuffer(lou, tablePtr, sentence, 4);
    expect(retried).toBe(full);
    lou._free(tablePtr);

    // Simulated ok === 0 with outLen < outCap must return "" rather than uninitialized buffer contents.
    const buf = new ArrayBuffer(1024);
    const heapU16 = new Uint16Array(buf);
    const heap32 = new Int32Array(buf);
    heapU16.fill(0x283f);
    let nextPtr = 64;
    const fakeLou = {
      HEAPU16: heapU16,
      HEAP32: heap32,
      _malloc: (size: number) => {
        const ptr = nextPtr;
        nextPtr += Math.ceil(size / 8) * 8;
        return ptr;
      },
      _free: () => {},
      _lou_translateString: (
        _table: number,
        _inbuf: number,
        inlen: number,
        _outbuf: number,
        outlen: number,
      ) => {
        heap32[inlen >> 2] = 5;
        heap32[outlen >> 2] = 3; // outLen < outCap, but ok === 0
        return 0;
      },
    };
    expect(translateLiblouisBuffer(fakeLou, 8, "hello", 64)).toBe("");
  });

  it("resolves sub-path URLs and appends ?retry=N on dynamic-import retries", () => {
    const root = liblouisAssetUrls("https://layerling.com/?editor=1", 0);
    expect(root.base).toBe("https://layerling.com/liblouis/");
    expect(root.scriptUrl).toBe("https://layerling.com/liblouis/liblouis.js");
    expect(root.tableUrl("en-ueb-g2.ctb")).toBe("https://layerling.com/liblouis/tables/en-ueb-g2.ctb");
    expect(root.locateFile("liblouis.wasm")).toBe("https://layerling.com/liblouis/liblouis.wasm");

    const sub = liblouisAssetUrls("https://example.org/tools/layerling/?editor=1", 0);
    expect(sub.base).toBe("https://example.org/tools/layerling/liblouis/");
    expect(sub.scriptUrl).toBe("https://example.org/tools/layerling/liblouis/liblouis.js");
    expect(sub.tableUrl("spaces.uti")).toBe("https://example.org/tools/layerling/liblouis/tables/spaces.uti");
    expect(sub.locateFile("liblouis.wasm")).toBe("https://example.org/tools/layerling/liblouis/liblouis.wasm");

    const retry1 = liblouisAssetUrls("https://example.org/tools/layerling/", 1);
    expect(retry1.scriptUrl).toBe("https://example.org/tools/layerling/liblouis/liblouis.js?retry=1");
    expect(retry1.locateFile("liblouis.wasm")).toBe("https://example.org/tools/layerling/liblouis/liblouis.wasm");
  });

  it("uses browser loader in Electron renderer (process.type === 'renderer') and retries with ?retry=1 after a failed first try", async () => {
    vi.resetModules();
    const origWindow = (globalThis as Record<string, unknown>).window;
    const origFetch = globalThis.fetch;
    const origType = (process as unknown as Record<string, unknown>).type;
    const requestedUrls: string[] = [];
    try {
      (process as unknown as Record<string, unknown>).type = "renderer";
      (globalThis as Record<string, unknown>).window = { location: { href: "http://127.0.0.1:1/sub/" } };
      globalThis.fetch = (async (url: string | URL) => {
        requestedUrls.push(String(url));
        throw new Error("offline");
      }) as typeof fetch;

      const fresh = await import("@/lib/brailleLiblouis");
      await expect(fresh.loadLiblouis()).rejects.toThrow();
      expect(requestedUrls.some((u) => u.startsWith("http://127.0.0.1:1/sub/liblouis/tables/"))).toBe(true);
      expect(fresh.isLiblouisLoaded()).toBe(false);

      // Second attempt still invokes browser loader (not poisoned) and can be retried.
      requestedUrls.length = 0;
      await expect(fresh.loadLiblouis()).rejects.toThrow();
      expect(requestedUrls.some((u) => u.startsWith("http://127.0.0.1:1/sub/liblouis/tables/"))).toBe(true);
    } finally {
      if (origWindow === undefined) delete (globalThis as Record<string, unknown>).window;
      else (globalThis as Record<string, unknown>).window = origWindow;
      globalThis.fetch = origFetch;
      if (origType === undefined) delete (process as unknown as Record<string, unknown>).type;
      else (process as unknown as Record<string, unknown>).type = origType;
      vi.resetModules();
    }
  });

  it("removes confirmed dead exports cellToUnicodeBraille and setLiblouisAssetBase", () => {
    expect("cellToUnicodeBraille" in brailleMod).toBe(false);
    expect("setLiblouisAssetBase" in liblouisMod).toBe(false);
  });
});
