import { reportApi } from "../lib/api";
import { toErrorResponse } from "../lib/errors";
import { getInstallId } from "../lib/installId";
import type { Message, Reply } from "../lib/messages";
import { onSavedChanged } from "../lib/saved";
import { BADGE_ALARM, updateBadge } from "./badge";
import { getDetails } from "./details";
import { lookupFromTab } from "./fromTab";
import { runLookup } from "./lookup";

const MENU_ID = "qalm-lookup";

// sidePanel.open() needs the user gesture, so it is always called before any await.
const openPanel = (tabId: number) => void chrome.sidePanel.open({ tabId }).catch(() => {});

chrome.runtime.onInstalled.addListener(({ reason }) => {
  void getInstallId();
  chrome.contextMenus.create({ id: MENU_ID, title: "Look up with Qalm", contexts: ["selection"] }, () => {
    void chrome.runtime.lastError; // already exists after an update
  });
  void chrome.alarms.create(BADGE_ALARM, { periodInMinutes: 30 });
  if (reason === chrome.runtime.OnInstalledReason.INSTALL) {
    void chrome.tabs.create({ url: chrome.runtime.getURL("welcome/index.html") });
  }
  void updateBadge();
});

chrome.runtime.onStartup.addListener(() => void updateBadge());
chrome.alarms.onAlarm.addListener((a) => a.name === BADGE_ALARM && void updateBadge());
onSavedChanged(() => void updateBadge());

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID || tab?.id === undefined) return;
  openPanel(tab.id);
  void lookupFromTab(tab, info.selectionText, info.frameId);
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command !== "lookup" || tab?.id === undefined) return;
  openPanel(tab.id);
  void lookupFromTab(tab);
});

function reply<T>(work: Promise<T>, send: (r: Reply<T>) => void): true {
  work.then(
    (data) => send({ ok: true, data }),
    (e: unknown) => send({ ok: false, error: toErrorResponse(e) }),
  );
  return true; // keep the channel open for the async reply
}

chrome.runtime.onMessage.addListener((msg: Message, sender, send) => {
  switch (msg.type) {
    case "lookup":
      if (sender.tab?.id !== undefined) openPanel(sender.tab.id);
      void runLookup(msg.request);
      return false;
    case "details":
      return reply(getDetails(msg.word, msg.arabicType), send);
    case "report":
      return reply(reportApi(msg.report).then(() => null), send);
    default:
      return false;
  }
});
