import "../shared.css";
import "./styles.css";
import { API_URL } from "../lib/api";
import { h } from "../lib/dom";
import { testGroqKey, type KeyTest } from "../lib/groq";
import { getOwnKey, removeOwnKey, requestGroqAccess, saveOwnKey } from "../lib/ownKey";
import { getSettings, onSettingsChanged, setSiteDisabled, updateSettings, type Settings } from "../lib/settings";
import { bindSettingSelects } from "../lib/settingsFields";
import { fireAndForget } from "../lib/safe";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function render(s: Settings) {
  bindSettingSelects(s);
  const dbl = $<HTMLInputElement>("doubleClick");
  dbl.checked = s.doubleClick;
  dbl.onchange = () => fireAndForget(updateSettings({ doubleClick: dbl.checked }));
  $("sites").replaceChildren(
    ...(s.disabledSites.length
      ? s.disabledSites.map((site) =>
          h("li", {}, site, h("button", { class: "link", onclick: () => fireAndForget(setSiteDisabled(site, false)) }, "Enable")),
        )
      : [h("li", { class: "hint" }, "None. Use the toolbar popup to turn Qalam off on a site.")]),
  );
}

// ─── Own Groq key ────────────────────────────────────────────────────────────

const input = $<HTMLInputElement>("groqKey");
const status = $("keyStatus");
const removeBtn = $<HTMLButtonElement>("removeKey");

const TEST_MESSAGES: Record<KeyTest, string> = {
  ok: "Key works.",
  invalid: "That key didn't work. Check that you copied all of it.",
  offline: "Couldn't reach Groq. Check your connection and try again.",
};

function setStatus(text: string, ok?: boolean) {
  status.textContent = text;
  status.className = `hint ${ok === undefined ? "" : ok ? "ok" : "bad"}`;
}

/** Runs from a click, so the api.groq.com permission prompt is allowed. */
async function check(): Promise<KeyTest | null> {
  const key = input.value.trim();
  if (!key) {
    setStatus("Paste your key first.", false);
    return null;
  }
  if (!(await requestGroqAccess())) {
    setStatus("Qalam needs permission to talk to api.groq.com to use your key.", false);
    return null;
  }
  setStatus("Checking…");
  const result = await testGroqKey(key);
  setStatus(TEST_MESSAGES[result], result === "ok");
  return result;
}

$("testKey").onclick = () => fireAndForget(check());
$("saveKey").onclick = async () => {
  if ((await check()) !== "ok") return;
  await saveOwnKey(input.value);
  removeBtn.hidden = false;
  setStatus("Saved. Lookups now use your own key.", true);
};
removeBtn.onclick = async () => {
  await removeOwnKey();
  input.value = "";
  removeBtn.hidden = true;
  setStatus("Removed. Qalam is back to the free shared service.");
};

// ─── Init ────────────────────────────────────────────────────────────────────

$<HTMLAnchorElement>("privacy").href = `${API_URL}/privacy`;
fireAndForget(getSettings().then(render));
onSettingsChanged(render);
fireAndForget(getOwnKey().then((key) => {
  if (!key) return;
  input.value = key;
  removeBtn.hidden = false;
}));
