"use client";

import { useState } from "react";
import type { ToolCard } from "@/lib/toolCardIndex";

/** The picture of a tool or shape. It holds no words, and the text beside it says the same, so it has no description. Offline it is not there, and its room goes too. */
export function ToolCardPicture({ card }: { card: ToolCard }) {
  const [missing, setMissing] = useState(false);
  if (!card.p || missing) return null;
  const squareIcon = Boolean(card.w && card.h && card.w === card.h);
  if (squareIcon) {
    return (
      <span className="tool-card-picture-icon" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- the shape library's own crisp icon */}
        <img src={card.p} width={card.w} height={card.h} alt="" onError={() => setMissing(true)} />
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- a small picture of the guide, from the site's own folder
  return <img className="tool-card-picture" src={card.p} width={card.w} height={card.h} alt="" onError={() => setMissing(true)} />;
}
