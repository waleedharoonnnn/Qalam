import { describe, expect, it } from "vitest";
import manifest from "../public/manifest.json";

describe("manifest", () => {
  it("is MV3 named Qalm with every entry wired up", () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.name).toBe("Qalm");
    expect(manifest.background.service_worker).toBe("background.js");
    expect(manifest.content_scripts[0]?.js).toEqual(["content.js"]);
    expect(manifest.side_panel.default_path).toBe("sidepanel/index.html");
    expect(manifest.action.default_popup).toBe("popup/index.html");
    expect(manifest.options_page).toBe("options/index.html");
  });
});
