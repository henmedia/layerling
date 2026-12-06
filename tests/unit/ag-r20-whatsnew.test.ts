import { describe, expect, it } from "vitest";
import whatsNew from "@/lib/whatsNew.json";
import { parseWhatsNewEntries, whatsNewGuideLinks } from "@/lib/whatsNew";

const card = (n: number, extra: Record<string, unknown> = {}) => ({ title: { en: `Card ${n}` }, body: { en: "Body" }, ...extra });

describe("parseWhatsNewEntries keeps guide links and long releases (AG round 20)", () => {
  it("keeps a card's guide link from the network, only in the expected shape", () => {
    const [entry] = parseWhatsNewEntries([{
      version: "1.194.0",
      items: [
        card(1, { guide: { section: "tapeMeasure" } }),
        card(2, { guide: [{ section: "skadis", label: { en: "Wall" }, html: "<b>" }, { chapter: "../../evil" }, { section: 3 }] }),
        card(3, { guide: "tapeMeasure" }),
      ],
    }]);
    expect(entry.items[0].guide).toEqual({ section: "tapeMeasure" });
    expect(entry.items[1].guide).toEqual({ section: "skadis", label: { en: "Wall" } });
    expect(entry.items[2].guide).toBeUndefined();
  });

  it("keeps every card of a release with more than 20", () => {
    const [entry] = parseWhatsNewEntries([{ version: "1.168.0", items: Array.from({ length: 33 }, (_, n) => card(n)) }]);
    expect(entry.items).toHaveLength(33);
  });

  it("the shipped list parses to itself, guide links included", () => {
    const parsed = parseWhatsNewEntries(whatsNew, Infinity);
    expect(parsed.map((entry) => entry.items.length)).toEqual((whatsNew as Array<{ items: unknown[] }>).map((entry) => entry.items.length));
    const linked = (whatsNew as Array<{ items: Array<{ guide?: unknown }> }>).flatMap((entry) => entry.items).filter((item) => item.guide).length;
    expect(parsed.flatMap((entry) => entry.items).filter((item) => item.guide).length).toBe(linked);
  });

  it("the 1.194.0 cards for Wall-System, Picture frame and Tool insert link into the guide", () => {
    const entry = parseWhatsNewEntries(whatsNew).find((candidate) => candidate.version === "1.194.0");
    for (const start of ["Wall-System", "Picture frame", "Tool insert"]) {
      const item = entry?.items.find((candidate) => candidate.title.en.startsWith(start));
      expect(item && whatsNewGuideLinks(item, "en")).toHaveLength(1);
    }
  });
});
