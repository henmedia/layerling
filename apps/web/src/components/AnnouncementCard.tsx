"use client";

import { Megaphone, X } from "lucide-react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { useEffect, useRef, useState } from "react";
import { announcementInlines, SUPPORT_LINK_TARGET, type Announcement, type AnnouncementImage } from "@/lib/announcements";
import { localizedText, t } from "@/lib/i18n";
import { scrollIntoViewSmooth } from "@/lib/scrollIntoView";
import { supportLink, type SupportSettings } from "@/lib/supportLink";
import { useLanguage } from "@/lib/useLanguage";
import { whatsNewBlocks } from "@/lib/whatsNew";

// The same settings as the footer's support link, so an operator's own address
// or switch applies here too.
const SUPPORT_SETTINGS: SupportSettings = {
  url: process.env.NEXT_PUBLIC_SPONSOR_URL,
  label: process.env.NEXT_PUBLIC_SPONSOR_LABEL,
  hint: process.env.NEXT_PUBLIC_SUPPORT_HINT,
};

/** One paragraph or list point, with its links; a support link without a support page stays plain text. */
function Inlines({ text, supportHref }: { text: string; supportHref: string | null }) {
  return (
    <>
      {announcementInlines(text).map((part, index) => {
        if (part.kind === "text") return <span key={index}>{part.text}</span>;
        const href = part.href === SUPPORT_LINK_TARGET ? supportHref : part.href;
        if (!href) return <span key={index}>{part.label}</span>;
        if (href.startsWith("/assets/announcements/")) {
          return (
            <a key={index} href={href} download>
              {part.label}
            </a>
          );
        }
        return (
          <a key={index} href={href} target="_blank" rel="noreferrer">
            {part.label}
          </a>
        );
      })}
    </>
  );
}

/**
 * The announcement's picture, a link when it has one. A picture this copy does
 * not have (the live list can name one added after this release) is left out,
 * so the text still reads without a broken box above it.
 */
function AnnouncementPicture({
  image,
  alt,
  caption,
  supportHref,
  onError,
}: {
  image: AnnouncementImage;
  alt: string;
  caption: string | null;
  supportHref: string | null;
  onError: () => void;
}) {
  const imgClass = image.frameless ? "announcement-image is-frameless" : "announcement-image";
  const linkClass = image.frameless ? "announcement-image-link is-frameless" : "announcement-image-link";
  // eslint-disable-next-line @next/next/no-img-element -- a small picture from the site's own folder, no optimising needed
  const picture = <img className={imgClass} src={image.src} alt={alt} width={image.width} height={image.height} decoding="async" onError={onError} />;
  const linked = !image.href
    ? picture
    : image.href.startsWith("/assets/announcements/")
      ? <a className={linkClass} href={image.href} download>{picture}</a>
      : <a className={linkClass} href={image.href} target="_blank" rel="noreferrer">{picture}</a>;
  if (!caption && image.layout !== "side") return linked;
  return (
    <figure className={`announcement-figure${image.layout === "side" ? " is-side" : ""}`}>
      {linked}
      {caption ? (
        <figcaption className="announcement-caption">
          {caption.split("\n").map((line, index) => (
            <span key={index} className="announcement-caption-line">
              <Inlines text={line} supportHref={supportHref} />
            </span>
          ))}
        </figcaption>
      ) : null}
    </figure>
  );
}

/**
 * An announcement from the author on the start page, whole and in the reader's
 * language: paragraphs, list points and links. A long one scrolls inside the
 * card. "Hide" closes it in this browser, once it can be hidden (`dismissible`);
 * while it runs, the footer brings it back.
 */
export function AnnouncementCard({ announcement, dismissible, reveal = false, onClose }: { announcement: Announcement; dismissible: boolean; reveal?: boolean; onClose: () => void }) {
  const language = useLanguage();
  const cardRef = useRef<HTMLElement | null>(null);
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);
  // Opened again from the footer, far below: bring it up to where it is read.
  useEffect(() => {
    if (reveal) scrollIntoViewSmooth(cardRef.current, { block: "start" });
  }, [reveal]);
  const title = localizedText(announcement.title, language);
  const support = supportLink(SUPPORT_SETTINGS, language);
  const blocks = whatsNewBlocks(localizedText(announcement.text, language));
  const image = announcement.image && failedImageSrc !== announcement.image.src ? announcement.image : undefined;
  const isSide = image?.layout === "side";
  const pictureElement = image ? (
    <AnnouncementPicture
      image={image}
      alt={image.alt ? localizedText(image.alt, language) : title}
      caption={image.caption ? localizedText(image.caption, language) : null}
      supportHref={support?.href ?? null}
      onError={() => setFailedImageSrc(image.src)}
    />
  ) : null;
  const textBlocks = blocks.map((block, index) => block.kind === "paragraph"
    ? <p key={index}><Inlines text={block.text} supportHref={support?.href ?? null} /></p>
    : (
      <ul key={index}>
        {block.items.map((item, itemIndex) => (
          <li key={itemIndex}><Inlines text={item} supportHref={support?.href ?? null} /></li>
        ))}
      </ul>
    ));

  return (
    <aside ref={cardRef} className="whats-new announcement" role="region" aria-label={title}>
      <header className="whats-new-header">
        <span className="whats-new-icon" aria-hidden="true">
          <Megaphone size={20} strokeWidth={2.4} />
        </span>
        <strong>{title}</strong>
        <GuideHelpLink section="whatsNew" />
        {dismissible ? (
          <button className="whats-new-close" type="button" aria-label={t("announcement.hide")} title={t("announcement.hide")} onClick={onClose}>
            <X size={16} />
          </button>
        ) : null}
      </header>
      <div className={`whats-new-body announcement-body${isSide ? " has-side-image" : ""}`}>
        {isSide ? (
          <>
            <div className="announcement-text">{textBlocks}</div>
            {pictureElement}
          </>
        ) : (
          <>
            {pictureElement}
            {textBlocks}
          </>
        )}
      </div>
      {dismissible ? (
        <footer className="whats-new-footer">
          <button className="whats-new-done" type="button" onClick={onClose}>
            {t("announcement.hide")}
          </button>
        </footer>
      ) : null}
    </aside>
  );
}
