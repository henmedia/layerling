import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { slugify } from "../../scripts/build-guide.mjs";
import { MESSAGES_TR } from "@/lib/messages.tr";

const guide = resolve(process.cwd(), "docs/guide/tr");

it("the 3D mouse is \"3D fare\" in every Turkish message and guide chapter", () => {
  expect((MESSAGES_TR as Record<string, string>)["workspace.spaceMouse"]).toBe("3D fare");
  expect(Object.entries(MESSAGES_TR).filter(([, text]) => /3B fare/i.test(String(text))).map(([key]) => key)).toEqual([]);
  expect(readdirSync(guide).filter((name) => /3B fare/i.test(readFileSync(resolve(guide, name), "utf8")))).toEqual([]);
});

it("links given out to the renamed question still land", () => {
  const now = "3D farem algılanmıyor veya ters yöne dönüyor. Ne yapabilirim?";
  expect(readFileSync(resolve(guide, "18-faq.md"), "utf8")).toContain(`### ${now}\n`);
  expect(readFileSync(resolve(process.cwd(), "scripts/build-guide.mjs"), "utf8"))
    .toContain(`"${slugify(now)}": ["${slugify("3B farem algılanmıyor veya ters yöne dönüyor. Ne yapabilirim?")}"]`);
});
