import { describe, expect, it } from "vitest";
import { guideFold, guideForms, guidePrepare, guideSearch, type GuideSearchEntry } from "@/lib/guideSearchCore";
import { helpSummary, lookupHelp } from "@/lib/guideHelp";

function oldGuideFold(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const letter = text.charAt(i).toLowerCase().normalize("NFD").charAt(0);
    // Since gp33-06: "ґ" as "г" and the typographic apostrophes as the straight one (Ukrainian).
    out += ({ "ł": "l", "ґ": "г", "’": "'", "‘": "'", "ʼ": "'" } as Record<string, string>)[letter] ?? letter;
  }
  return out;
}

function oldGuideForms(word: string, umlauts: boolean): string[] {
  const forms = [word];
  if (umlauts) {
    const plain = word.split("ae").join("a").split("oe").join("o").split("ue").join("u");
    if (plain !== word) forms.push(plain);
  }
  if (word.indexOf("ss") >= 0) forms.push(word.split("ss").join(String.fromCharCode(223)));
  if (word.indexOf(String.fromCharCode(223)) >= 0) forms.push(word.split(String.fromCharCode(223)).join("ss"));
  const spellings = [
    "color colour", "gray grey", "center centre", "centered centred", "centering centring",
    "meter metre", "neighbor neighbour", "license licence", "labeled labelled", "modeled modelled",
    "modeling modelling", "canceled cancelled", "beveled bevelled", "mold mould", "fiber fibre", "miter mitre",
  ];
  for (let s = 0; s < spellings.length; s++) {
    const pair = spellings[s].split(" ");
    for (let side = 0; side < 2; side++) {
      if (word.indexOf(pair[side]) >= 0) forms.push(word.split(pair[side]).join(pair[1 - side]));
    }
  }
  return forms;
}

describe("Audit gp19-51: guideFold, guideForms, and lookupHelp parity", () => {
  it("guideFold matches the reference across all 65,536 UTF-16 code units", () => {
    let diffs = 0;
    for (let code = 0; code <= 0xffff; code++) {
      const ch = String.fromCharCode(code);
      if (guideFold(ch) !== oldGuideFold(ch)) diffs++;
    }
    expect(diffs).toBe(0);
  });

  it("guideFold matches the reference across 2,000 seeded multi-language strings", () => {
    const alphabet = "ABCXYZabcxyz0123456789 .,;:!?'\"-_/()ÄÖÜäöüßŁłÉÈÊéèêÑñÇçÅåØøŽžČčŠš日本語العربية";
    let seed = 0x51a7c3;
    const next = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed;
    };
    let diffs = 0;
    for (let i = 0; i < 2000; i++) {
      const len = next() % 64;
      let s = "";
      for (let j = 0; j < len; j++) {
        // Mix pure-ASCII and mixed-Unicode strings
        const poolLen = i % 3 === 0 ? 70 : alphabet.length;
        s += alphabet[next() % poolLen];
      }
      if (guideFold(s) !== oldGuideFold(s)) diffs++;
    }
    expect(diffs).toBe(0);
  });

  it("guideForms matches the reference for spelling pairs, umlauts, and sharp-s", () => {
    const words = [
      "color", "colour", "beveled", "bevelled", "mold", "mould", "groesse", "größe",
      "flaeche", "center", "centre", "miter", "mitre", "plain", "fiber", "fibre",
    ];
    for (const w of words) {
      for (const umlauts of [false, true]) {
        expect(guideForms(w, umlauts)).toEqual(oldGuideForms(w, umlauts));
      }
    }
  });

  it("lookupHelp returns identical best and more matches reusing folded text", () => {
    const entries: GuideSearchEntry[] = [
      { c: "Edges", h: "Chamfer", u: "edges.html#chamfer", t: 'Use "Chamfer" to bevel sharp edges on solid bodies.' },
      { c: "Kanten", h: "Fase", u: "edges.html#fase", t: "Mit „Fase“ lassen sich Kanten abschrägen. Die Größe wird in Millimetern angegeben." },
      { c: "Tools", h: "Overview", u: "tools.html#overview", t: "Chamfer and fillet tools are found in the ribbon. Another sentence about chamfer." },
      { c: "Export", h: "", u: "export.html", t: "Export chamfered models to 3MF or STEP." },
    ];
    const prepared = guidePrepare(entries);
    const en = lookupHelp(prepared, "Chamfer", "en");
    expect(en.best?.entry.h).toBe("Chamfer");
    expect(en.best?.summary).toBe(helpSummary(entries[0], "Chamfer"));
    expect(en.more.length).toBe(2);
    expect(en.more[0].summary).toBe(helpSummary(en.more[0].entry, "Chamfer"));

    const de = lookupHelp(prepared, "Fase", "de");
    expect(de.best?.entry.h).toBe("Fase");
    expect(de.best?.summary).toBe(helpSummary(entries[1], "Fase"));

    // Sanity check: guideSearch still returns identical hits
    expect(guideSearch(prepared, "chamfer", 8, false).length).toBe(3);
  });
});
