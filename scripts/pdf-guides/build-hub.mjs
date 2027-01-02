/**
 * Generates `apps/web/public/pdfs.html` — the central 28-language download overview page
 * for all 7 official layerling PDF catalogues and printable cheat sheets — directly from
 * `docs/pdf-guides/ui.<lang>.json` so page strings and PDF titles never drift.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escape } from "../catalogue-print/layout.mjs";
import { readGuideUi, root } from "./load.mjs";

const LANGUAGES = [
  ["en", "English"], ["de", "Deutsch"], ["fr", "Français"], ["es", "Español"],
  ["it", "Italiano"], ["nl", "Nederlands"], ["pt-br", "Português (BR)"], ["pt-pt", "Português (PT)"],
  ["pl", "Polski"], ["cs", "Čeština"], ["da", "Dansk"], ["sv", "Svenska"],
  ["nb", "Norsk"], ["fi", "Suomi"], ["hu", "Magyar"], ["ro", "Română"],
  ["sl", "Slovenščina"], ["tr", "Türkçe"], ["ru", "Русский"], ["uk", "Українська"],
  ["ar", "العربية"], ["he", "עברית"], ["ja", "日本語"], ["ko", "한국어"],
  ["zh-cn", "简体中文"], ["zh-tw", "繁體中文"], ["th", "ไทย"], ["ms", "Bahasa Melayu"],
];

const CARD_ORDER = ["cheatsheet", "3dprint", "sketch", "quickstart", "hardware", "tools", "shapes"];

export function buildHubHtml() {
  const dict = {};
  for (const [code] of LANGUAGES) {
    const ui = readGuideUi(code);
    dict[code] = ui.hub;
  }
  const en = dict.en;
  const langOptions = LANGUAGES.map(([code, name]) => `          <option value="${code}">${name}</option>`).join("\n");
  // The English cards stand in the page itself: without JavaScript the downloads are still there.
  const staticCards = CARD_ORDER.map((id) => {
    const card = en.cards[id];
    return `        <article class="pdf-card">
          <span class="pdf-meta">${escape(card.meta)}</span>
          <h2>${escape(card.title)}</h2>
          <p>${escape(card.desc)}</p>
          <a class="pdf-btn" href="https://layerling.com/downloads/layerling-${id}.pdf" target="_blank" rel="noopener noreferrer">${escape(en.download)}</a>
        </article>`;
  }).join("\n");
  const jsonBlob = JSON.stringify(dict).replace(/<\//g, "<\\/");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="https://layerling.com/pdfs.html" />
    <link rel="alternate" hreflang="x-default" href="https://layerling.com/pdfs.html" />
    <title>${en.pageTitle}</title>
    <meta name="description" content="${en.metaDescription}" />
    <link rel="icon" href="/assets/layerling/layerling-logo.svg" />
    <script>try{var t=localStorage.getItem("layerling.theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;else if(t==="graphite"){document.documentElement.dataset.theme="dark";document.documentElement.dataset.palette="graphite"}else if(t==="silver"){document.documentElement.dataset.theme="light";document.documentElement.dataset.palette="silver"}}catch(e){}</script>
    <style>
      :root {
        color-scheme: light;
        --ink: #231a11;
        --muted: #7a6650;
        --ground: #fbf8f0;
        --card: #ffffff;
        --edge: #ede4d4;
        --chip-bg: #f6efe2;
        --chip-ink: #8f5005;
        --accent: #ad6206;
        --accent-ink: #ffffff;
      }
      [data-theme="dark"] {
        color-scheme: dark;
        --ink: #f3ece2;
        --muted: #b7a690;
        --ground: #18130e;
        --card: #221b14;
        --edge: #382d22;
        --chip-bg: #2f251b;
        --chip-ink: #f0a442;
        --accent: #d97c0b;
        --accent-ink: #18130e;
      }
      [data-palette="silver"] {
        --ink: #1b1e23;
        --muted: #5d6470;
        --ground: #f4f5f7;
        --card: #ffffff;
        --edge: #dfe3e8;
        --chip-bg: #eef0f4;
        --chip-ink: #945205;
      }
      [data-theme="dark"][data-palette="graphite"] {
        --ink: #eceff4;
        --muted: #a2aab6;
        --ground: #16181d;
        --card: #1f2229;
        --edge: #313640;
        --chip-bg: #282c35;
        --chip-ink: #f0a442;
      }
      @media (prefers-color-scheme: dark) {
        :root:not([data-theme]) {
          color-scheme: dark;
          --ink: #f3ece2;
          --muted: #b7a690;
          --ground: #18130e;
          --card: #221b14;
          --edge: #382d22;
          --chip-bg: #2f251b;
          --chip-ink: #f0a442;
          --accent: #d97c0b;
          --accent-ink: #18130e;
        }
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        padding: 0 16px 64px;
        background: var(--ground);
        color: var(--ink);
        font: 15px/1.6 "Avenir Next", Avenir, "Segoe UI", "Helvetica Neue", Arial, sans-serif;
      }
      header {
        display: flex;
        align-items: center;
        gap: 12px;
        max-width: 860px;
        margin: 0 auto;
        padding: 18px 0;
        border-bottom: 1px solid var(--edge);
      }
      header img { width: 40px; height: 40px; }
      header a { color: inherit; text-decoration: none; }
      .brand { flex: 1; min-width: 0; }
      .name { font-size: 21px; font-weight: 800; letter-spacing: -0.035em; }
      .name .tld { font-size: 0.62em; font-weight: 800; letter-spacing: -0.02em; color: #c96a08; }
      .claim { color: var(--muted); font-size: 12px; font-weight: 600; }
      .lang {
        font: inherit; font-size: 13px; font-weight: 600;
        padding: 5px 10px; border-radius: 6px;
        color: var(--ink); background: var(--card); border: 1px solid var(--edge); cursor: pointer;
      }
      main {
        max-width: 860px;
        margin: 28px auto 0;
        padding: 26px 28px;
        background: var(--card);
        border: 1px solid var(--edge);
        border-radius: 10px;
      }
      h1 { margin: 0 0 8px; font-size: 26px; letter-spacing: -0.02em; text-wrap: balance; }
      .intro { margin: 0 0 22px; color: var(--muted); max-width: 68ch; }
      .grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px;
      }
      @media (max-width: 640px) {
        .grid { grid-template-columns: 1fr; }
        main { padding: 18px 16px; }
      }
      .pdf-card {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 16px 18px;
        border: 1px solid var(--edge);
        border-radius: 9px;
        background: var(--ground);
      }
      .pdf-meta {
        display: inline-block;
        align-self: flex-start;
        padding: 2px 9px;
        border-radius: 99px;
        background: var(--chip-bg);
        color: var(--chip-ink);
        font-size: 11.5px;
        font-weight: 700;
      }
      .pdf-card h2 { margin: 2px 0 0; font-size: 16.5px; line-height: 1.25; }
      .pdf-card p { margin: 0; font-size: 13.5px; line-height: 1.48; color: var(--muted); flex: 1; }
      .pdf-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        align-self: flex-start;
        margin-top: 6px;
        padding: 7px 14px;
        border-radius: 7px;
        background: var(--accent);
        color: var(--accent-ink);
        font-size: 13px;
        font-weight: 700;
        text-decoration: none;
      }
      .pdf-btn:hover { filter: brightness(1.08); }
      .foot-actions {
        margin-top: 22px;
        padding-top: 16px;
        border-top: 1px solid var(--edge);
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 10px;
        font-size: 13px;
        color: var(--muted);
      }
      .foot-actions a { color: var(--accent); font-weight: 700; text-decoration: none; }
      .foot-actions a:hover { text-decoration: underline; }
    </style>
  </head>
  <body>
    <header>
      <a href="/" aria-label="layerling"><img src="/assets/layerling/layerling-logo.svg" alt="" /></a>
      <div class="brand">
        <a href="/"><div class="name">layerling<span class="tld">.com</span></div></a>
        <div class="claim" id="claim">${en.claim}</div>
      </div>
      <select class="lang" id="lang" aria-label="Language">
${langOptions}
      </select>
    </header>
    <main>
      <h1 id="h1">${en.h1}</h1>
      <p class="intro" id="intro">${en.intro}</p>
      <div class="grid" id="grid">
${staticCards}
      </div>
      <div class="foot-actions">
        <span id="badge">${en.badgeAllLangs}</span>
        <a href="/" id="openEditor">${en.openEditor}</a>
      </div>
    </main>
    <script>
      (function () {
        var DICT = ${jsonBlob};
        var ORDER = ${JSON.stringify(CARD_ORDER)};
        var RTL = { ar: true, he: true };
        var select = document.getElementById("lang");
        var grid = document.getElementById("grid");

        var has = function (code) { return Boolean(code) && Object.prototype.hasOwnProperty.call(DICT, code); };

        function matchLang(raw) {
          if (!raw) return null;
          var norm = String(raw).trim().toLowerCase().replace(/_/g, "-");
          if (has(norm)) return norm;
          var parts = norm.split("-");
          /* The spellings a browser uses for the languages kept apart by region, as in support.html. */
          if (parts[0] === "no" || parts[0] === "nn") return "nb";
          if (parts[0] === "zh") return /-(?:hant|tw|hk|mo)(?:-|$)/.test(norm) ? "zh-tw" : "zh-cn";
          if (parts[0] === "pt") return parts[1] === "br" ? "pt-br" : "pt-pt";
          if (parts.length >= 2 && has(parts[0] + "-" + parts[1])) return parts[0] + "-" + parts[1];
          if (has(parts[0])) return parts[0];
          return null;
        }

        function pickLang() {
          var q = matchLang(new URLSearchParams(location.search).get("lang"));
          if (q) return q;
          try {
            var saved = matchLang(localStorage.getItem("layerling.language"));
            if (saved) return saved;
          } catch (e) {}
          var list = Array.isArray(navigator.languages) && navigator.languages.length ? navigator.languages : [navigator.language || "en"];
          for (var i = 0; i < list.length; i++) {
            var hit = matchLang(list[i]);
            if (hit) return hit;
          }
          return "en";
        }

        function pdfUrl(id, lang) {
          return "https://layerling.com/downloads/layerling-" + id + (lang === "en" ? "" : "-" + lang) + ".pdf";
        }

        function render(lang) {
          var safeLang = has(lang) ? lang : "en";
          var t = DICT[safeLang];
          document.documentElement.lang = safeLang;
          document.documentElement.dir = Object.prototype.hasOwnProperty.call(RTL, safeLang) ? "rtl" : "ltr";
          document.title = t.pageTitle;
          var description = document.querySelector('meta[name="description"]');
          if (description) description.setAttribute("content", t.metaDescription);
          document.getElementById("claim").textContent = t.claim;
          document.getElementById("h1").textContent = t.h1;
          document.getElementById("intro").textContent = t.intro;
          document.getElementById("badge").textContent = t.badgeAllLangs;
          document.getElementById("openEditor").textContent = t.openEditor;
          select.value = safeLang;
          grid.innerHTML = "";
          ORDER.forEach(function (id) {
            var c = (t.cards && t.cards[id]) || DICT.en.cards[id];
            var card = document.createElement("article");
            card.className = "pdf-card";
            var meta = document.createElement("span");
            meta.className = "pdf-meta";
            meta.textContent = c.meta;
            var h2 = document.createElement("h2");
            h2.textContent = c.title;
            var p = document.createElement("p");
            p.textContent = c.desc;
            var a = document.createElement("a");
            a.className = "pdf-btn";
            a.href = pdfUrl(id, safeLang);
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            a.textContent = t.download;
            card.append(meta, h2, p, a);
            grid.append(card);
          });
        }

        select.addEventListener("change", function () {
          var next = select.value;
          try {
            var url = new URL(location.href);
            url.searchParams.set("lang", next);
            history.replaceState(null, "", url);
          } catch (e) {}
          render(next);
        });

        render(pickLang());
        var now = new Date();
        var month = now.getMonth();
        var day = now.getDate();
        var seasonalLogo = (month === 11 && day === 31) || (month === 0 && day === 1)
          ? "/assets/layerling/layerling-logo-newyear.svg"
          : month === 11
            ? "/assets/layerling/layerling-logo-xmas.svg"
            : "";
        if (seasonalLogo) {
          var icon = document.querySelector('link[rel="icon"]');
          if (icon) icon.setAttribute("href", seasonalLogo);
          var logo = document.querySelector('header img[src="/assets/layerling/layerling-logo.svg"]');
          if (logo) logo.setAttribute("src", seasonalLogo);
        }
      })();
    </script>
  </body>
</html>
`;
}

const isEntry = path.resolve(process.argv[1] || "") === path.resolve(fileURLToPath(import.meta.url));
if (isEntry) {
  const out = path.join(root, "apps/web/public/pdfs.html");
  writeFileSync(out, buildHubHtml(), "utf8");
  console.log(`Wrote ${out}`);
}
