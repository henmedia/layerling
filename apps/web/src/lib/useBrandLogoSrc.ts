"use client";

import { useEffect, useState } from "react";
import { BRAND_LOGO_DEFAULT, getBrandLogoSrc } from "./brandLogo";

/**
 * Returns the brand logo URL, switching to the separate December logo on the client.
 * Starts with the default URL so static HTML and initial hydration always match,
 * regardless of which month the build was generated in.
 */
export function useBrandLogoSrc(): string {
  const [src, setSrc] = useState(BRAND_LOGO_DEFAULT);
  useEffect(() => {
    const next = getBrandLogoSrc();
    if (next !== BRAND_LOGO_DEFAULT) setSrc(next);
  }, []);
  return src;
}
