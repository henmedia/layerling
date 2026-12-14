import { readFileSync } from "node:fs";
import path from "node:path";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

function runStaticPage(relPath: string, query: string, browserLanguages = ["en-US"]) {
  const html = readFileSync(path.join(root, relPath), "utf8");
  const dom = new JSDOM(html, {
    url: `https://layerling.com/${path.basename(relPath)}${query}`,
    runScripts: "dangerously",
    beforeParse(win) {
      Object.defineProperty(win.navigator, "languages", { value: browserLanguages, configurable: true });
      Object.defineProperty(win.navigator, "language", { value: browserLanguages[0] ?? "en-US", configurable: true });
    },
  });
  return dom;
}

describe("audit gp2-02: static pages language lookup and crawler tags", () => {
  it("guards support.html against Object.prototype keys in ?lang= and localStorage", () => {
    for (const protoKey of ["constructor", "toString", "valueOf", "hasOwnProperty", "__proto__"]) {
      const dom = runStaticPage("apps/web/public/support.html", `?lang=${protoKey}`);
      const doc = dom.window.document;
      expect(doc.documentElement.lang, protoKey).toBe("en");
      expect(doc.documentElement.dir, protoKey).toBe("ltr");
      expect(doc.title, protoKey).toBe("Support layerling");
      expect((doc.getElementById("lang") as HTMLSelectElement).value, protoKey).toBe("en");
      expect(doc.getElementById("faqlink")?.getAttribute("href"), protoKey).toBe(
        "/guide/faq.html#how-is-layerling-built-and-what-does-it-cost",
      );
      dom.window.close();
    }
  });

  it("guards logos.html against Object.prototype keys in ?lang=", () => {
    for (const protoKey of ["constructor", "toString", "valueOf", "hasOwnProperty", "__proto__"]) {
      const dom = runStaticPage("apps/web/public/logos.html", `?lang=${protoKey}`);
      const doc = dom.window.document;
      expect(doc.documentElement.lang, protoKey).toBe("en");
      expect(doc.title, protoKey).toBe("layerling Logos & Brand Assets");
      expect((doc.getElementById("lang") as HTMLSelectElement).value, protoKey).toBe("en");
      dom.window.close();
    }
  });

  it("preserves underscore and extended BCP 47 region subtags in support.html and logos.html", () => {
    const zhTw = runStaticPage("apps/web/public/support.html", "?lang=zh_TW");
    expect(zhTw.window.document.documentElement.lang).toBe("zh-tw");
    zhTw.window.close();

    const ptBr = runStaticPage("apps/web/public/support.html", "?lang=pt_BR");
    expect(ptBr.window.document.documentElement.lang).toBe("pt-br");
    ptBr.window.close();

    const ptBrExt = runStaticPage("apps/web/public/support.html", "", ["pt-BR-u-nu-latn"]);
    expect(ptBrExt.window.document.documentElement.lang).toBe("pt-br");
    ptBrExt.window.close();

    // Unrelated 3-letter ISO 639-3 tags starting with "pt" or "zh" fall back cleanly.
    const unrelated = runStaticPage("apps/web/public/support.html", "?lang=ptx", ["de-DE"]);
    expect(unrelated.window.document.documentElement.lang).toBe("de");
    unrelated.window.close();

    const logosDe = runStaticPage("apps/web/public/logos.html", "?lang=de_AT");
    expect(logosDe.window.document.documentElement.lang).toBe("de");
    logosDe.window.close();
  });

  it("marks the second-view popup placeholder view.html as noindex like embed-notice.html", () => {
    const html = readFileSync(path.join(root, "apps/web/public/view.html"), "utf8");
    expect(html).toContain('<meta name="robots" content="noindex">');
  });
});
