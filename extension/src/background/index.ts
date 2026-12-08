import { reportApi } from "../lib/api";
import { toErrorResponse } from "../lib/errors";
import { getInstallId } from "../lib/installId";
import type { Reply } from "../lib/messages";
import { onSavedChanged } from "../lib/saved";
import { BADGE_ALARM, updateBadge } from "./badge";
import { getDetails } from "./details";
import { lookupFromTab } from "./fromTab";
import { parseIncoming } from "./incoming";
import { runLookup } from "./lookup";
import { fireAndForget } from "../lib/safe";

const MENU_ID = "qalam-lookup";

// sidePanel.open() needs the user gesture, so it is always called before any await.
const openPanel = (tabId: number) => void chrome.sidePanel.open({ tabId }).catch(() => {});

chrome.runtime.onInstalled.addListener(({ reason }) => {
  fireAndForget(getInstallId());
  chrome.contextMenus.create({ id: MENU_ID, title: "Look up with Qalam", contexts: ["selection"] }, () => {
    void chrome.runtime.lastError; // already exists after an update
  });
  fireAndForget(chrome.alarms.create(BADGE_ALARM, { periodInMinutes: 30 }));
  if (reason === chrome.runtime.OnInstalledReason.INSTALL) {
    fireAndForget(chrome.tabs.create({ url: chrome.runtime.getURL("welcome/index.html") }));
  }
  fireAndForget(updateBadge());
});

chrome.runtime.onStartup.addListener(() => fireAndForget(updateBadge()));
chrome.alarms.onAlarm.addListener((a) => a.name === BADGE_ALARM && fireAndForget(updateBadge()));
onSavedChanged(() => fireAndForget(updateBadge()));

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID || tab?.id === undefined) return;
  openPanel(tab.id);
  fireAndForget(lookupFromTab(tab, info.selectionText, info.frameId));
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command !== "lookup" || tab?.id === undefined) return;
  openPanel(tab.id);
  fireAndForget(lookupFromTab(tab));
});

function reply<T>(work: Promise<T>, send: (r: Reply<T>) => void): true {
  work.then(
    (data) => send({ ok: true, data }),
    (e: unknown) => send({ ok: false, error: toErrorResponse(e) }),
  );
  return true; // keep the channel open for the async reply
}

chrome.runtime.onMessage.addListener((raw: unknown, sender, send) => {
  const msg = parseIncoming(raw, sender);
  if (!msg) return false;
  switch (msg.type) {
    case "lookup":
      if (sender.tab?.id !== undefined) openPanel(sender.tab.id);
      fireAndForget(runLookup(msg.request));
      return false;
    case "details":
      return reply(getDetails(msg.word, msg.arabicType), send);
    case "report":
      return reply(reportApi(msg.report).then(() => null), send);
    default:
      return false;
  }
});
