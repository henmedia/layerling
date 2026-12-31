/**
 * The area the settings window is to open at, asked for before it opens (the menu of a ribbon group asks for the
 * Ribbon area, Discussion #3227). The window reads it as it is first drawn and forgets it then.
 */
let requested: "ribbon" | null = null;

export function requestSettingsSection(section: "ribbon") {
  requested = section;
}

export function requestedSettingsSection() {
  return requested;
}

export function forgetRequestedSettingsSection() {
  requested = null;
}
