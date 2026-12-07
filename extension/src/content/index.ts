import type { Message } from "../lib/messages";
import { readSelection } from "./selection";
import { watchSiteSettings, type SiteSettings } from "./siteSettings";
import { watchSelections } from "./watcher";

let settings: SiteSettings = { doubleClick: false, disabledSites: [] };
watchSiteSettings((s) => (settings = s));

const siteEnabled = () => !settings.disabledSites.includes(location.hostname);

watchSelections({ enabled: siteEnabled, doubleClick: () => settings.doubleClick });

chrome.runtime.onMessage.addListener((msg: Message, _sender, send) => {
  if (msg.type === "getSelection") {
    // Alt+Q and the context menu are explicit requests, so they work even on disabled sites.
    const picked = readSelection();
    if (!picked) return false; // let the frame that has the selection answer
    send(picked.info);
  } else if (msg.type === "getHost" && window === window.top) {
    send(location.hostname);
  }
  return false;
});
