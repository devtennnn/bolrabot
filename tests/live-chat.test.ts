import "./test-env";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { TgMessage } from "../src/lib/telegram";
import { messagePreview } from "../src/modules/handlers";
import { getManifest, getModules } from "../src/modules/manifests";

const msg = (extra: Partial<TgMessage>): TgMessage => ({ message_id: 1, chat: { id: 5, type: "private" }, ...extra });

test("live chat preview shows text, caption or the kind of message", () => {
  assert.equal(messagePreview(msg({ text: "  hello  " })), "hello");
  assert.equal(messagePreview(msg({ photo: [{}], caption: "this one?" })), "this one?");
  assert.equal(messagePreview(msg({ photo: [{}] })), "[photo]");
  assert.equal(messagePreview(msg({ video_note: {} })), "[video note]");
  assert.equal(messagePreview(msg({ sticker: { emoji: "😀" } })), "[sticker 😀]");
  assert.equal(messagePreview(msg({})), "");
  assert.equal(messagePreview(msg({ text: "x".repeat(900) })).length, 500);
});

test("live chat runs after every feature that answers messages", () => {
  const lc = getManifest("live_chat")!;
  for (const m of getModules()) if (["welcome", "inline_menu", "auto_reply", "lead_form"].includes(m.id)) assert.ok(m.priority < lc.priority, m.id);
  assert.equal(getManifest("live_chat", "km")!.priority, lc.priority);
});
