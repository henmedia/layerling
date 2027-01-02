"use client";

import { Heart, Sparkles } from "lucide-react";
import { memo, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { isSchoolEmbed } from "@/lib/embedMode";
import { useFocusFooterPeek } from "@/lib/focusMode";
import { guideHref, logosHref, pdfsHref } from "@/lib/guideLinks";
import { LANGUAGE_INFO, t, type Language } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import { useSimpleMode } from "@/lib/useSimpleMode";
import { shownVersion } from "@/lib/shownVersion.mjs";
import { SOURCE_CODE_URL, releaseNotesUrl, runsOnThisComputer, type AppUpdateInfo } from "@/lib/appUpdate";
import { useAppUpdate } from "@/lib/useAppUpdate";
import { SHOW_WHATS_NEW_EVENT } from "@/lib/useWhatsNew";
import { InstallAppHint } from "@/components/InstallAppHint";
import { TabletHint } from "@/components/TabletHint";
import { lazyPanel } from "@/lib/lazyPanel";

const PenHoverTips = lazyPanel<NonNullable<ComponentProps<typeof import("@/components/PenHoverTips").PenHoverTips>>>(
  () => import("@/components/PenHoverTips").then((mod) => mod.PenHoverTips),
  () => null,
);
import { SupportNudge } from "@/components/SupportNudge";
import { supportCardEnabled, supportLink, type SupportSettings } from "@/lib/supportLink";

export { SOURCE_CODE_URL };

/** Der Verweis in der Fußzeile zeigt auf die Anleitung in der gewählten Sprache. */
function readmeUrl(language: Language) {
  return `${SOURCE_CODE_URL.replace(/\/+$/, "")}/blob/main/${LANGUAGE_INFO[language].readme}`;
}

// German readers are already gathered in the drucktipps3d forum this project
// grew out of; everyone else is pointed at GitHub Discussions instead, since
// a German forum means nothing to them. Which is which sits with the language
// (languages.ts).
function communityUrl(language: Language) {
  return LANGUAGE_INFO[language].communityUrl;
}

/** The Layerling User Group on Facebook, for every language: many users meet there, not everyone is on GitHub. */
export const FACEBOOK_GROUP_URL = "https://www.facebook.com/groups/1652302960025098/";

// Whoever operates a layerling installation may be required to publish a legal
// notice - in Germany every business site needs an Impressum. The pages differ
// per operator and are not part of this project, so they are linked through
// build-time variables and the links disappear when nothing is configured. An
// operator-supplied label wins outright, in whichever language they wrote it;
// only the built-in fallback follows the reader's own language.
const LEGAL_LINK_SOURCES = [
  {
    url: process.env.NEXT_PUBLIC_IMPRINT_URL,
    label: process.env.NEXT_PUBLIC_IMPRINT_LABEL,
    fallbackLabel: "imprint",
  },
  {
    url: process.env.NEXT_PUBLIC_PRIVACY_URL,
    label: process.env.NEXT_PUBLIC_PRIVACY_LABEL,
    fallbackLabel: "privacy",
  },
] as const;

function legalLinks(language: Language) {
  return LEGAL_LINK_SOURCES.map((link) => ({
    href: link.url?.trim() ?? "",
    label: link.label?.trim() || LANGUAGE_INFO[language].legal[link.fallbackLabel],
  })).filter((link) => link.href.length > 0);
}

// Everyone sees the way to support the project. Whoever runs an installation
// may name an address of their own through build-time variables, just like the
// legal pages, or switch the built-in link and the reminder card off.
const SUPPORT_SETTINGS: SupportSettings = {
  url: process.env.NEXT_PUBLIC_SPONSOR_URL,
  label: process.env.NEXT_PUBLIC_SPONSOR_LABEL,
  hint: process.env.NEXT_PUBLIC_SUPPORT_HINT,
};

// The footer reads as two halves: what this installation is on the left, where
// the project lives on the right. Middle dots separate the parts and sit in
// their own spans, so they are neither clickable nor read aloud. Entries that
// are not configured drop out without leaving a stray dot behind.
function joinWithDots(items: ReactNode[]) {
  return items
    .filter(Boolean)
    .flatMap((item, index) =>
      index === 0
        ? [item]
        : [
            <span className="dashboard-legal-dot" aria-hidden="true" key={`dot-${index}`}>
              &middot;
            </span>,
            item,
          ],
    );
}


/**
 * Dieselbe Zeile auf der Startseite und unter dem Arbeitsbereich. Im Editor
 * liegt sie als schmales Band am unteren Rand, deshalb bekommt sie dort eine
 * zweite Klasse statt einer eigenen Kopie des Markups.
 */
export const AppFooter = memo(function AppFooter({
  variant = "dashboard",
  version,
  showHoverHints,
  hoverHintsSkip,
  toolCards,
  placing = false,
  updateInfo,
  onBugReport,
  onShowWelcome,
  onShowAnnouncement,
  memoryMeter,
  focusFooterPeek = false,
}: {
  variant?: "dashboard" | "editor";
  version: string;
  /** Off keeps the hover bubble of the installed app and the pen away too (Discussion #2400). */
  showHoverHints?: boolean;
  /** Controls that get no hover bubble while the hints are off only on the workplane (Discussion #2459). */
  hoverHintsSkip?: (element: Element) => boolean;
  /** The help cards of the ribbon's tools (Discussion #3140). */
  toolCards?: boolean;
  /** True while a shape hangs on the pointer waiting to be placed: keeps hover cards away. */
  placing?: boolean;
  updateInfo?: AppUpdateInfo | null;
  /** Im Editor: den Entwurf als Fehlerbericht speichern. */
  onBugReport?: () => void;
  /** On the start page once the welcome guide was closed: the way to bring it back. */
  onShowWelcome?: () => void;
  /** On the start page while an announcement runs that was closed here: the way to read it again. */
  onShowAnnouncement?: () => void;
  /** In the editor: the memory bar, in the middle between the two halves (PR #2817). */
  memoryMeter?: ReactNode;
  /** In focus mode (outside preview/presentation): reveal the footer when the pointer rests at the bottom edge. */
  focusFooterPeek?: boolean;
}) {
  const language = useLanguage();
  const simpleMode = useSimpleMode();
  const sponsor = supportLink(SUPPORT_SETTINGS, language);
  const discord = LANGUAGE_INFO[language].discord;
  const { update: hookUpdate } = useAppUpdate(version, updateInfo === undefined && !simpleMode);
  const update = updateInfo !== undefined ? updateInfo : hookUpdate;
  // On someone's own computer the release page does not say how to update,
  // so the notice points at the steps instead. Decided after mount: the
  // exported page cannot know where it will be opened.
  const [runsLocally, setRunsLocally] = useState(false);
  const [hideFacebook, setHideFacebook] = useState(false);
  useEffect(() => {
    setRunsLocally(runsOnThisComputer());
    setHideFacebook(isSchoolEmbed());
  }, []);

  const footerRef = useRef<HTMLElement | null>(null);
  const focusFooterShown = useFocusFooterPeek(variant === "editor" && focusFooterPeek, footerRef);
  const editorFooterClass = focusFooterShown ? "dashboard-legal editor-legal focus-footer-shown" : "dashboard-legal editor-legal";

  // The footer is all links out of the program: the project, the forum, the release notes, the support page (#695). Only
  // the memory bar is none, and keeps its place in the row under the workspace.
  // The hover bubble leads nowhere either, and its cards explain the few tools there are.
  const hoverTips = variant === "editor" && showHoverHints !== false ? <PenHoverTips skip={hoverHintsSkip} cards={toolCards} placing={placing} /> : null;
  if (simpleMode) return <>{hoverTips}{memoryMeter ? <footer ref={footerRef} className={editorFooterClass}>{memoryMeter}</footer> : null}</>;

  return (
    <>
    {variant === "editor" ? <InstallAppHint variant="editor" /> : null}
    {variant === "editor" ? <TabletHint variant="editor" /> : null}
    {hoverTips}
    {sponsor && supportCardEnabled(SUPPORT_SETTINGS) ? <SupportNudge href={sponsor.href} /> : null}
    <footer ref={footerRef} className={variant === "editor" ? editorFooterClass : "dashboard-legal"}>
      <div className="dashboard-legal-group">
        {joinWithDots([
          sponsor ? (
            <a
              className="dashboard-legal-sponsor"
              href={sponsor.href}
              target="_blank"
              rel="noreferrer"
              key="sponsor"
              title={sponsor.label || t("dashboard.sponsor")}
            >
              <Heart size={13} aria-hidden="true" />
              {sponsor.label || t("dashboard.sponsor")}
            </a>
          ) : null,
          onShowAnnouncement ? (
            <a
              href="#announcement"
              key="announcement"
              title={t("announcement.footerLink")}
              onClick={(event) => {
                event.preventDefault();
                onShowAnnouncement();
              }}
            >
              {t("announcement.footerLink")}
            </a>
          ) : null,
          onShowWelcome ? (
            <a
              href="#welcome"
              key="welcome"
              title={t("dashboard.welcomeLink")}
              onClick={(event) => {
                event.preventDefault();
                onShowWelcome();
              }}
            >
              {t("dashboard.welcomeLink")}
            </a>
          ) : null,
          <a href={t("welcome.guideUrl")} target="_blank" rel="noreferrer" key="guide" title={t("dashboard.userGuide")}>
            {t("dashboard.userGuide")}
          </a>,
          // The frequent questions, between the guide and the places to ask: most of what is asked there is answered here.
          // The keys, on the start page, where no design is open to show them (Discussion #2450).
          variant === "dashboard" ? (
            <a href={guideHref(language, "shortcuts")} target="_blank" rel="noreferrer" key="shortcuts" title={t("dashboard.shortcutsLink")}>
              {t("dashboard.shortcutsLink")}
            </a>
          ) : null,
          <a href={guideHref(language, "faq")} target="_blank" rel="noreferrer" key="faq" title={t("dashboard.faq")}>
            {t("dashboard.faq")}
          </a>,
          <a href={communityUrl(language)} target="_blank" rel="noreferrer" key="community" title={t("dashboard.forum")}>
            {t("dashboard.forum")}
          </a>,
          discord ? (
            <a href={discord.url} target="_blank" rel="noreferrer" key="discord" title={discord.hint}>
              Discord
            </a>
          ) : null,
          // Short names keep both halves of the footer on one line: the longer wording is the tooltip.
          !hideFacebook ? (
            <a href={FACEBOOK_GROUP_URL} target="_blank" rel="noreferrer" key="facebook" title={t("dashboard.facebookGroup")}>
              Facebook
            </a>
          ) : null,
          // Logos, profile banners and badges to download: on the start page only, the editor's row is full (there the
          // command search finds the page). The short word keeps the row on one line, the tooltip says the rest.
          variant === "dashboard" ? (
            <a href={pdfsHref(language)} target="_blank" rel="noreferrer" key="pdfs" title={t("dashboard.pdfsLink")}>
              PDFs
            </a>
          ) : null,
          variant === "dashboard" ? (
            <a href={logosHref(language)} target="_blank" rel="noreferrer" key="logos" title={t("dashboard.logosLink")}>
              Logos
            </a>
          ) : null,
          // Ein Link in Knopfrolle: so traegt er die Farben der Fusszeile in
          // jedem Thema, und die Werkzeugleiste wird nicht breiter.
          onBugReport ? (
            <a
              href="#"
              role="button"
              key="bug-report"
              data-tool-card="top-bug-report"
              title={t("editor.bugReportHint")}
              onClick={(event) => {
                event.preventDefault();
                onBugReport();
              }}
            >
              {t("editor.bugReport")}
            </a>
          ) : null,
          // On the start page the legal pages go to the line below, beside the trademark note, so the links above fit on
          // one line (Discussion #2450).
          ...(variant === "dashboard" ? [] : legalLinks(language).map((link) => (
            <a key={link.href} href={link.href} title={link.label}>{link.label}</a>
          ))),
        ])}
      </div>
      {memoryMeter}
      <div className="dashboard-legal-group">
        {joinWithDots([
          <a href={readmeUrl(language)} target="_blank" rel="noreferrer" key="readme" title={t("dashboard.projectOnGitHub")}>
            GitHub
          </a>,
          // Only on the start page, where the list is shown.
          variant === "dashboard" ? (
            <a
              href="#"
              role="button"
              key="whats-new"
              onClick={(event) => {
                event.preventDefault();
                window.dispatchEvent(new Event(SHOW_WHATS_NEW_EVENT));
              }}
            >
              {t("whatsNew.footerLink")}
            </a>
          ) : null,
          // Only the version: the words are the tooltip, which keeps the line short in every language (Discussion #2450).
          <a href={releaseNotesUrl()} target="_blank" rel="noreferrer" key="releases" title={t("dashboard.releaseNotesTitle")} data-help={t("dashboard.footerHelp")}>
            {t("dashboard.releaseNotes", { version: shownVersion(version) })}
          </a>,
          update ? (
            <a
              className="dashboard-legal-update"
              href={runsLocally ? guideHref(language, undefined, "faqOwnCopyUpdates") : update.releaseUrl}
              target="_blank"
              rel="noreferrer"
              key="update-available"
              title={runsLocally ? t("dashboard.updateLocalHint") : t("dashboard.updateAvailable", { version: shownVersion(update.latestVersion) })}
            >
              <Sparkles size={13} aria-hidden="true" />
              <span>{t("dashboard.updateAvailable", { version: shownVersion(update.latestVersion) })}</span>
            </a>
          ) : null,
        ])}
      </div>
      {variant === "dashboard" ? (
        <p className="dashboard-trademark">
          {joinWithDots([
            ...legalLinks(language).map((link) => (
              <a key={link.href} href={link.href}>{link.label}</a>
            )),
            <span key="trademark">{t("footer.trademark")}</span>,
          ])}
        </p>
      ) : null}
    </footer>
    </>
  );
});
