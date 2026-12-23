// Magpie agent plugin for Pi Roam (https://docs.earendil.com/pi/latest/roam).
//
// Pi Roam reads owned model providers from ~/.config/pi/server/<name>/models.json
// (live read). A compatible endpoint has no model catalog of its own, so the
// models must be listed in that provider. This plugin writes providers.magpie
// into the default Pi's models.json with Magpie's gateway and current catalog
// (including context/output limits, image input, thinking levels and prices),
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
  description:
    "Sync Magpie models to Pi Roam with context window, output limit, image input, thinking levels and prices.",
  descriptions: {
    zh: "将 Magpie 模型同步到 Pi Roam，并设置上下文窗口、输出上限、图片输入、推理档位和价格。",
  },
  notice:
    "Choose your model in Pi Roam. If the list does not update, restart Pi Roam or reopen its model picker. Keep only one Pi Roam plugin enabled.",
};

// Map Magpie's reasoning levels onto Pi Roam's thinkingLevelMap. Omitted levels
// are offered through high; an explicit null hides a level the model lacks.
function thinkingLevels(efforts) {
  if (!Array.isArray(efforts)) return;
  const levels = {
    off: null,
    minimal: null,
    low: null,
    medium: null,
    high: null,
    xhigh: null,
    max: null,
  };
  for (const effort of efforts) {
    if (typeof effort !== "string") continue;
    const key =
      effort === "none"
        ? "off"
        : effort === "light"
          ? "low"
          : effort === "extra_high"
            ? "xhigh"
            : effort;
    if (
      Object.prototype.hasOwnProperty.call(levels, key) &&
      (!levels[key] || key === effort)
    ) {
      levels[key] = effort;
    }
  }
  if (Object.keys(levels).some((key) => key !== "off" && levels[key])) {
    return levels;
  }
}

// Magpie sends decimal USD per token; Pi Roam uses USD per million tokens.
function rate(value) {
  if (typeof value !== "string" || !/^\d+(\.\d+)?$/.test(value)) return;
  const amount = Number(value + "e6");
  if (Number.isFinite(amount)) return amount;
}

function modelCost(pricing) {
  if (!pricing) return;
  const input = rate(pricing.prompt);
  const output = rate(pricing.completion);
  const cacheRead = rate(pricing.input_cache_read ?? "0");
  const cacheWrite = rate(pricing.input_cache_write ?? "0");
  if ([input, output, cacheRead, cacheWrite].every(Number.isFinite)) {
    return { input, output, cacheRead, cacheWrite };
  }
}

// One Magpie model as a Pi Roam models.json entry.
function modelEntry(model) {
  const id = typeof model.id === "string" ? model.id.trim() : "";
  const entry = { id };
  if (typeof model.name === "string" && model.name.trim() !== "") {
    entry.name = model.name.trim();
  }
  if (Number.isSafeInteger(model.context) && model.context > 0) {
    entry.contextWindow = model.context;
  }
  if (Number.isSafeInteger(model.output) && model.output > 0) {
    entry.maxTokens = Math.min(model.output, entry.contextWindow ?? model.output);
  }
  if (model.images === true) {
    entry.input = ["text", "image"];
  }
  const levels = thinkingLevels(model.efforts);
  if (levels) {
    entry.reasoning = true;
    entry.thinkingLevelMap = levels;
  }
  const cost = modelCost(model.pricing);
  if (cost) {
    entry.cost = cost;
  }
  return entry;
}

export function connect({ gateway, models }) {
  const list = Array.isArray(models) ? models : [];
  const entries = [];
  const seen = new Set();
  for (const model of list) {
    if (!model || typeof model !== "object") continue;
    const id = typeof model.id === "string" ? model.id.trim() : "";
    if (!id || seen.has(id)) continue;
    seen.add(id);
    entries.push(modelEntry(model));
  }
  // Pi Roam rejects an empty compatible provider: abort before Magpie edits
  // models.json so the previous list stays intact.
  if (entries.length === 0) {
    throw new Error(
      "No models visible to Pi Roam. Expose a model in Magpie or disconnect Pi Roam.",
    );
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
export const _internal = {
  modelEntry,
  thinkingLevels,
  modelCost,
  rate,
  entries: (models) =>
    connect({ gateway: { v1: "", key: "" }, models }).providers.magpie.models,
};
