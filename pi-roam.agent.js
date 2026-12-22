// Magpie agent plugin for Pi Roam (https://docs.earendil.com/pi/latest/roam).
//
// Pi Roam reads owned model providers from ~/.config/pi/server/<name>/models.json
// (live read). A compatible endpoint has no model catalog of its own, so the
// models must be listed in that provider. This plugin writes providers.magpie
// into the default Pi's models.json with Magpie's gateway and current catalog,
// and leaves every other provider the user configured untouched.

export const agent = {
  id: "pi-roam",
  name: "Pi Roam",
  icon: "https://radius.earendil.com/assets/pi/favicon.svg",
  config: "~/.config/pi/server/default/models.json",
  format: "json",
  // Only write providers.magpie; keep the user's own providers beside it and
  // let Magpie remove just this member on disconnect.
  merge: ["providers"],
  // Detect a desktop Pi Roam install on this Mac.
  dir: "~/Library/Application Support/Pi/pis/default",
  website: "https://docs.earendil.com/pi/latest/roam",
  description: "Adds Magpie's models to Pi Roam as a compatible model provider.",
  descriptions: {
    zh: "把 Magpie 的模型作为兼容模型提供商接入 Pi Roam。",
  },
  notice: "Pi Roam reads models.json live. If the Magpie models do not appear yet, restart Pi Roam or reopen its model picker.",
};

export function connect({ gateway, models }) {
  const list = Array.isArray(models) ? models : [];
  const entries = [];
  for (const model of list) {
    const id = model && typeof model.id === "string" ? model.id : "";
    if (!id) continue;
    const entry = { id };
    if (typeof model.name === "string" && model.name.trim() !== "") {
      entry.name = model.name.trim();
    }
    entries.push(entry);
  }

  return {
    providers: {
      magpie: {
        baseUrl: gateway.v1,
        api: "openai-completions",
        apiKey: gateway.key,
        models: entries,
      },
    },
  };
}

// Test seams only. Magpie ignores exports other than `agent` and `connect`.
export const _internal = { entries: (models) => connect({ gateway: { v1: "", key: "" }, models }).providers.magpie.models };
