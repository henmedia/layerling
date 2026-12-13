import { existsSync } from "node:fs";

export const CHROMIUM_CANDIDATES = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];

export function findChromium(envVars = ["CHROME_PATH"], exists = existsSync, env = process.env) {
  const candidates = [
    ...envVars.map((name) => env[name]),
    ...CHROMIUM_CANDIDATES,
  ].filter(Boolean);
  return candidates.find((candidate) => exists(candidate)) ?? null;
}
