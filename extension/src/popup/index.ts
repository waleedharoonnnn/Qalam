import "../shared.css";
import "./styles.css";
import { requestLookup, type Message } from "../lib/messages";
import { getSettings, setSiteDisabled } from "../lib/settings";
import { bindSettingSelects } from "../lib/settingsFields";
import { fireAndForget } from "../lib/safe";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

async function init() {
  const settings = await getSettings();
  bindSettingSelects(settings);
  $("open-settings").onclick = () => fireAndForget(chrome.runtime.openOptionsPage());

  // Search: any language. sidePanel.open must run inside the submit gesture, so the
  // window id is fetched up front.
  const { id: windowId } = await chrome.windows.getCurrent();
  const form = $<HTMLFormElement>("search");
  const query = $<HTMLInputElement>("query");
  const submit = form.querySelector("button") as HTMLButtonElement;
  submit.disabled = windowId === undefined;
  form.onsubmit = (e) => {
    e.preventDefault();
    const selection = query.value.trim();
    if (!selection || windowId === undefined) return;
    void chrome.sidePanel.open({ windowId }).catch(() => {});
    void requestLookup({ selection, context: { before: "", after: "" } }).finally(() => window.close());
  };

  // "Disable on this site": the page's content script reports its hostname.
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const host = tab?.id === undefined ? undefined : await hostOf(tab.id);
  if (host) {
    $("site").textContent = host;
    const toggle = $<HTMLInputElement>("site-off");
    toggle.checked = settings.disabledSites.includes(host);
    toggle.onchange = () => fireAndForget(setSiteDisabled(host, toggle.checked));
    $("site-row").hidden = false;
  }
}

async function hostOf(tabId: number): Promise<string | undefined> {
  try {
    const host = (await chrome.tabs.sendMessage(tabId, { type: "getHost" } satisfies Message)) as unknown;
    return typeof host === "string" && host ? host : undefined;
  } catch {
    return undefined; // pages where content scripts can't run (chrome://, the Web Store)
  }
}

fireAndForget(init());
