"use client";

import { useEffect, useState } from "react";
import { BRAND_LOGO_DEFAULT, getBrandLogoSrc } from "./brandLogo";

/**
 * Returns the brand logo URL, switching to the seasonal logo on the client
 * (Dec 1–30 Christmas tree, Dec 31–Jan 1 fireworks).
 * Starts with the default URL so static HTML and initial hydration always match,
 * regardless of which date the build was generated on.
 */
export function useBrandLogoSrc(): string {
  const [src, setSrc] = useState(BRAND_LOGO_DEFAULT);
  useEffect(() => {
    const next = getBrandLogoSrc();
    if (next !== BRAND_LOGO_DEFAULT) setSrc(next);
  }, []);
  return src;
}
