import "../shared.css";
import "./styles.css";
import { LOOKUP_KEY, type LookupState } from "../lib/messages";
import { dueWords, listSaved, onSavedChanged } from "../lib/saved";
import { renderResult } from "./result/view";
import { reviewView } from "./review/view";
import { savedView } from "./saved/view";
import { setupTabs, type Tab } from "./tabs";
import { fireAndForget } from "../lib/safe";

const panel = (id: string) => document.getElementById(id) as HTMLElement;

let active: Tab = "result";
const select = setupTabs((tab) => {
  active = tab;
  if (tab === "saved") fireAndForget(saved.refresh());
  if (tab === "review") fireAndForget(review.refresh());
});

const saved = savedView(panel("tab-saved"), () => select("result"));
const review = reviewView(panel("tab-review"), () => active === "review");

async function updateDueCount() {
  const due = dueWords(await listSaved(), Date.now()).length;
  panel("due-count").textContent = due ? String(due) : "";
}

onSavedChanged(() => {
  fireAndForget(updateDueCount());
  fireAndForget(saved.refresh());
  if (active === "review") fireAndForget(review.refresh());
});

// The current lookup lives in session storage, written by the service worker.
function show(state: LookupState | undefined, fromChange: boolean) {
  if (fromChange) select("result");
  renderResult(panel("tab-result"), state);
}

fireAndForget(chrome.storage.session.get(LOOKUP_KEY).then((s) => show(s[LOOKUP_KEY] as LookupState | undefined, false)));
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "session" && changes[LOOKUP_KEY]) show(changes[LOOKUP_KEY].newValue as LookupState | undefined, true);
});

fireAndForget(updateDueCount());
fireAndForget(saved.refresh());
