import { guideHref, type GuideChapter } from "@/lib/guideLinks";
import { LANGUAGE_INFO, type Language, type MessageKey } from "@/lib/i18n";
import { LAYERLING_VIDEOS } from "@/lib/layerlingVideos";

type Translate = (key: MessageKey) => string;

const STEPS = [
  ["welcome.step1Title", "welcome.step1Body"],
  ["welcome.step2Title", "welcome.step2Body"],
  ["welcome.step3Title", "welcome.step3Body"],
  ["welcome.step4Title", "welcome.step4Body"],
] as const satisfies ReadonlyArray<readonly [MessageKey, MessageKey]>;

/**
 * What comes ready to use, by what people build with it, each with a picture of things made in layerling (the same six
 * as in the READMEs' `docs/media/ready-to-use.webp`). Kept short: look through it now and then, and add a kind of part
 * once the library has grown one that no line covers.
 */
const INCLUDED = [
  ["welcome.includedStorageTitle", "welcome.includedStorageBody", "storage"],
  ["welcome.includedEnclosureTitle", "welcome.includedEnclosureBody", "enclosure"],
  ["welcome.includedMechanicsTitle", "welcome.includedMechanicsBody", "mechanics"],
  ["welcome.includedPlayTitle", "welcome.includedPlayBody", "play"],
  ["welcome.includedModelTitle", "welcome.includedModelBody", "model"],
  ["welcome.includedDecorTitle", "welcome.includedDecorBody", "decor"],
] as const satisfies ReadonlyArray<readonly [MessageKey, MessageKey, string]>;

/**
 * What layerling does, in a few groups. The full list is the guide chapter "features" the link below
 * leads to; a new feature goes there, and here only when a group no longer says what it is. The same
 * text is what search engines read (see StaticIntro).
 */
const GROUPS = [
  ["welcome.groupBuildTitle", "welcome.groupBuildBody"],
  ["welcome.groupEdgesTitle", "welcome.groupEdgesBody"],
  ["welcome.groupShapeTitle", "welcome.groupShapeBody"],
  ["welcome.groupFitTitle", "welcome.groupFitBody"],
  ["welcome.groupPrintTitle", "welcome.groupPrintBody"],
  ["welcome.groupFilesTitle", "welcome.groupFilesBody"],
  ["welcome.groupWayTitle", "welcome.groupWayBody"],
  ["welcome.groupAiTitle", "welcome.groupAiBody"],
] as const satisfies ReadonlyArray<readonly [MessageKey, MessageKey]>;

/** A bookmark by a member of the community that turns a Tinkercad design into a .lyl file; not part of layerling. */
export const TINKERCAD_IMPORTER_URL = "https://taylormadearmy.github.io/tinkercad-layerling-importer/";

/**
 * A chapter next to a language's guide overview ("/guide/index.html"). This text is also written out for every
 * language at build time, with nothing but the translations at hand, so the language is found by its overview's
 * folder; an overview of no known folder gets the English chapter name, which every language's guide has.
 */
function chapterHref(overview: string, chapter: GuideChapter) {
  const language = (Object.keys(LANGUAGE_INFO) as Language[]).find((code) => overview === `/${LANGUAGE_INFO[code].guideDir}/index.html`);
  if (language) return guideHref(language, chapter);
  return overview.replace(/index\.html$/, `${guideHref("en", chapter).split("/").pop()}`);
}

/**
 * The body of the welcome panel on the start page. The hidden texts for search engines leave the pictures out: a browser
 * fetches even lazy ones there, though the panel itself may be folded shut.
 */
export function WelcomeGuideBody({ tr, pictures = true }: { tr: Translate; pictures?: boolean }) {
  return (
    <>
      <p>{tr("welcome.lead")}</p>
      <div className="dashboard-welcome-more">
        <h3>{tr("welcome.includedTitle")}</h3>
        <p>{tr("welcome.includedLead")}</p>
        <ul className="dashboard-welcome-tiles">
          {INCLUDED.map(([title, body, picture]) => (
            <li key={title}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a small picture from the site's own folder, no optimising needed */}
              {pictures && <img src={`assets/welcome/${picture}.webp`} alt="" width={640} height={480} loading="lazy" decoding="async" />}
              <div>
                <strong>{tr(title)}</strong>
                <p>{tr(body)}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="dashboard-welcome-more">
        <h3>{tr("welcome.groupsTitle")}</h3>
        <ul>
          {GROUPS.map(([title, body]) => (
            <li key={title}>
              <strong>{tr(title)}:</strong> {tr(body)}
            </li>
          ))}
        </ul>
        <a className="dashboard-welcome-guide-link" href={chapterHref(tr("welcome.guideUrl"), "features")}>
          {tr("welcome.allFeatures")}
          <span aria-hidden="true">&rarr;</span>
        </a>
      </div>
      <p className="dashboard-welcome-switch">
        <strong>{tr("welcome.switchTitle")}</strong> {tr("welcome.switchBody")} {tr("welcome.switchImport")}{" "}
        <a href={TINKERCAD_IMPORTER_URL} target="_blank" rel="noopener noreferrer">
          {tr("welcome.switchImportLink")}
        </a>
      </p>
      <ol>
        {STEPS.map(([title, body]) => (
          <li key={title}>
            <strong>{tr(title)}</strong>
            <span>{tr(body)}</span>
          </li>
        ))}
      </ol>
      <div className="dashboard-welcome-more dashboard-welcome-videos">
        <h3>{tr("welcome.videosTitle")}</h3>
        <ul>
          {LAYERLING_VIDEOS.map((video) => (
            <li key={video.url}>
              <a href={video.url} target="_blank" rel="noopener noreferrer">
                {video.title}
              </a>{" "}
              <span className="dashboard-welcome-video-meta">
                {video.channel} · {video.lang}
              </span>
            </li>
          ))}
        </ul>
        <p className="dashboard-welcome-help">{tr("welcome.videosHint")}</p>
      </div>
      <div className="dashboard-welcome-more">
        <h3>{tr("welcome.localTitle")}</h3>
        <p>{tr("welcome.localBody")}</p>
      </div>
      <p className="dashboard-welcome-help">{tr("welcome.help")}</p>
      <a className="dashboard-welcome-guide-link" href={tr("welcome.guideUrl")}>
        {tr("welcome.guideLink")}
        <span aria-hidden="true">&rarr;</span>
      </a>
      <a className="dashboard-welcome-guide-link" href={chapterHref(tr("welcome.guideUrl"), "faq")}>
        {tr("dashboard.faq")}
        <span aria-hidden="true">&rarr;</span>
      </a>
    </>
  );
}
