"use client";

import { FileText } from "lucide-react";
import { toolsCatalogueUrl } from "@/lib/catalogueUrls";
import { t } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import { useSimpleMode } from "@/lib/useSimpleMode";

/**
 * Opens the printable PDF reference of workspace settings, common properties,
 * editing tools and keyboard shortcuts (`scripts/tools-catalogue`) in a new tab.
 */
export function ToolsCatalogueLink({ className = "", iconSize = 18, strokeWidth = 2 }: { className?: string; iconSize?: number; strokeWidth?: number }) {
  const language = useLanguage();
  // Like GuideHelpLink, external downloads stay hidden in Simple Mode.
  if (useSimpleMode()) return null;
  return (
    <a
      className={`guide-help-link ${className}`.trim()}
      href={toolsCatalogueUrl(language)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("workspace.toolsCatalogue")}
      title={t("workspace.toolsCatalogue")}
      data-testid="tools-catalogue-link"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <FileText size={iconSize} strokeWidth={strokeWidth} aria-hidden="true" />
    </a>
  );
}
