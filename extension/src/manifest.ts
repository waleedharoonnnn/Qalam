// manifest.json is generated at build time so host_permissions match VITE_API_URL.

export const GROQ_ORIGIN = "https://api.groq.com/*";

export function buildManifest(apiUrl: string, version: string) {
  return {
    manifest_version: 3,
    name: "Qalm",
    version,
    description: "Highlight Arabic on any page and see how every word is built.",
    minimum_chrome_version: "116",
    permissions: ["storage", "sidePanel", "contextMenus", "alarms"],
    host_permissions: [`${new URL(apiUrl).origin}/*`],
    // Requested only when the user adds their own Groq key.
    optional_host_permissions: [GROQ_ORIGIN],
    background: { service_worker: "background.js", type: "module" },
    content_scripts: [{ matches: ["<all_urls>"], js: ["content.js"], all_frames: true }],
    side_panel: { default_path: "sidepanel/index.html" },
    action: { default_title: "Qalm", default_popup: "popup/index.html" },
    options_page: "options/index.html",
    commands: {
      lookup: { suggested_key: { default: "Alt+Q" }, description: "Look up the selected text" },
    },
  };
}
