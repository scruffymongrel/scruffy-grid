import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

// The tests need a real rendering engine: the elements measure their children.
// puppeteer-core downloads no browser, so find one that is already installed.
const candidates = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];

function fromBbb(): string | undefined {
  try {
    const path = execFileSync("bbb", ["engine", "path"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return existsSync(path) ? path : undefined;
  } catch {
    return undefined;
  }
}

export function chromePath(): string {
  const fromEnv = process.env["CHROME_PATH"] ?? process.env["CHROME"];
  if (fromEnv) return fromEnv;
  const found = candidates.find((path) => existsSync(path)) ?? fromBbb();
  if (found) return found;
  throw new Error(
    "No Chrome found. Set CHROME_PATH to a Chrome, Chromium or chrome-headless-shell binary.",
  );
}
