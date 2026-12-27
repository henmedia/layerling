import { existsSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WelcomeGuideBody } from "@/components/WelcomeGuide";
import { translate } from "@/lib/i18n";

describe("start page: what comes ready to use", () => {
  const html = renderToStaticMarkup(createElement(WelcomeGuideBody, { tr: (key) => translate("en", key) }));

  it("has a picture for each of the six kinds, from a folder next to the page, loaded only when seen", () => {
    const pictures = [...html.matchAll(/<img[^>]*src="([^"]+)"[^>]*>/g)];
    expect(pictures).toHaveLength(6);
    for (const [tag, src] of pictures) {
      // Relative, so a copy in a subfolder finds them too.
      expect(src).toMatch(/^assets\/welcome\/[a-z]+\.webp$/);
      expect(existsSync(join(process.cwd(), "apps/web/public", src)), src).toBe(true);
      expect(tag).toContain('loading="lazy"');
    }
  });

  it("leaves them out of the hidden text for search engines, which would fetch them for nothing", () => {
    const text = renderToStaticMarkup(createElement(WelcomeGuideBody, { tr: (key) => translate("en", key), pictures: false }));
    expect(text).not.toContain("<img");
    expect(text).toContain(translate("en", "welcome.includedStorageBody"));
  });
});
