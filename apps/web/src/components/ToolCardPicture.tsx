"use client";

import { useState } from "react";
import type { ToolCard } from "@/lib/toolCardIndex";

/** The picture of a tool, before and after. It holds no words, and the text beside it says the same, so it has no description. Offline it is not there, and its room goes too. */
export function ToolCardPicture({ card }: { card: ToolCard }) {
  const [missing, setMissing] = useState(false);
  if (!card.p || missing) return null;
  // eslint-disable-next-line @next/next/no-img-element -- a small picture of the guide, from the site's own folder
  return <img className="tool-card-picture" src={card.p} width={card.w} height={card.h} alt="" onError={() => setMissing(true)} />;
}
