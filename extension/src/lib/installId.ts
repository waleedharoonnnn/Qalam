const KEY = "installId";

/** Random install ID (UUID) sent as x-install-id; created on install, or lazily if missing. */
export async function getInstallId(): Promise<string> {
  const stored = (await chrome.storage.local.get(KEY))[KEY];
  if (typeof stored === "string") return stored;
  const id = crypto.randomUUID();
  await chrome.storage.local.set({ [KEY]: id });
  return id;
}
