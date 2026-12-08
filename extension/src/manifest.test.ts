import { describe, expect, it } from "vitest";
import { buildManifest } from "./manifest";

describe("manifest", () => {
  const m = buildManifest("https://qalam.vercel.app", "1.2.3");

  it("is MV3 named Qalam with every entry wired up", () => {
    expect(m.manifest_version).toBe(3);
    expect(m.name).toBe("Qalam");
    expect(m.version).toBe("1.2.3");
    expect(m.background.service_worker).toBe("background.js");
    expect(m.content_scripts[0]).toEqual({ matches: ["<all_urls>"], js: ["content.js"], all_frames: true });
    expect(m.side_panel.default_path).toBe("sidepanel/index.html");
    expect(m.action.default_popup).toBe("popup/index.html");
    expect(m.options_page).toBe("options/index.html");
    expect(m.commands.lookup.suggested_key.default).toBe("Alt+Q");
  });

  it("asks only for the API origin up front; Groq is optional", () => {
    expect(m.host_permissions).toEqual(["https://qalam.vercel.app/*"]);
    expect(m.optional_host_permissions).toEqual(["https://api.groq.com/*"]);
    expect(m.permissions).toEqual(["storage", "sidePanel", "contextMenus", "alarms"]);
    expect(buildManifest("http://localhost:3000/", "0.1.0").host_permissions).toEqual(["http://localhost:3000/*"]);
  });

  it("points every icon size at a file in public/icons", async () => {
    const { existsSync } = await import("node:fs");
    const sizes = ["16", "32", "48", "128"];
    expect(Object.keys(m.icons)).toEqual(sizes);
    expect(m.action.default_icon).toEqual(m.icons);
    for (const file of Object.values(m.icons)) {
      expect(existsSync(new URL(`../public/${file}`, import.meta.url))).toBe(true);
    }
  });
});
