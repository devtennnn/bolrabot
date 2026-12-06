import "./test-env";
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildMenu } from "../src/lib/commands";

test("the Telegram menu and description follow the enabled features", () => {
  const m = buildMenu("ហាងកាហ្វេ", [
    { moduleId: "shop", config: { command: "shop", lang: "km" } },
    { moduleId: "lead_form", config: { command: "/Order" } },
    { moduleId: "live_chat", config: {} },
    { moduleId: "inline_menu", config: { menus: [{ command: "menu", text: "📋 ម៉ឺនុយ\nmore" }, { command: "shop", text: "dup" }] } },
  ]);
  assert.deepEqual(m.commands.map((c) => c.command), ["start", "shop", "order", "menu"]);
  assert.ok(m.description.startsWith("👋 សូមស្វាគមន៍មកកាន់ ហាងកាហ្វេ!"));
  assert.ok(m.description.includes("/shop — 🛍") && m.description.includes("💬"));
  assert.ok(m.description.length <= 512 && m.shortDescription.length <= 120);
});

test("an English bot gets English texts, and a bare bot still explains how to start", () => {
  const en = buildMenu("Brew", [{ moduleId: "welcome", config: { text: "Hello!" } }]);
  assert.equal(en.commands[0].description, "Start");
  assert.equal(en.description, "👋 Welcome to Brew!\n\nTap START below to begin.");
  const km = buildMenu("Brew", [{ moduleId: "welcome", config: { text: "សួស្តី" } }]);
  assert.equal(km.commands[0].description, "ចាប់ផ្តើម");
});
