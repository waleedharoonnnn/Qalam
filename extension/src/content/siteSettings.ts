import { fireAndForget } from "../lib/safe";
// The two settings the content script needs, read without zod to keep content.js small.

export type SiteSettings = { doubleClick: boolean; disabledSites: string[] };

const DEFAULTS: SiteSettings = { doubleClick: false, disabledSites: [] };

async function read(): Promise<SiteSettings> {
  const raw = await chrome.storage.sync.get(DEFAULTS);
  return {
    doubleClick: raw.doubleClick === true,
    disabledSites: Array.isArray(raw.disabledSites) ? raw.disabledSites.filter((s) => typeof s === "string") : [],
  };
}

/** Calls back now and whenever the synced settings change. */
export function watchSiteSettings(listener: (s: SiteSettings) => void): void {
  fireAndForget(read().then(listener));
  chrome.storage.onChanged.addListener((_c, area) => {
    if (area === "sync") fireAndForget(read().then(listener));
  });
}
