import { dueWords, listSaved } from "../lib/saved";

export const BADGE_ALARM = "badge";

/** Toolbar badge = number of saved words due for review. */
export async function updateBadge(): Promise<void> {
  const due = dueWords(await listSaved(), Date.now()).length;
  await chrome.action.setBadgeBackgroundColor({ color: "#0f5e5c" });
  await chrome.action.setBadgeText({ text: due > 0 ? String(due > 99 ? "99+" : due) : "" });
}
