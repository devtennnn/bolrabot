import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { verifyInitData } from "../src/lib/webapp";

const token = "123456:ABCdefGhIJKlmnoPQRstuVWxyz012345678";
const now = 1_760_000_000;
const user = JSON.stringify({ id: 42, first_name: "Sok", username: "sok" });

/** initData signed the way Telegram signs it. */
function sign(fields: Record<string, string>, key = token) {
  const check = Object.entries(fields).map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const secret = createHmac("sha256", "WebAppData").update(key).digest();
  const hash = createHmac("sha256", secret).update(check).digest("hex");
  return new URLSearchParams({ ...fields, hash }).toString();
}

test("accepts initData signed with the bot's token", () => {
  const u = verifyInitData(sign({ auth_date: String(now - 60), query_id: "AAE", user }), token, now);
  assert.equal(u?.id, 42);
  assert.equal(u?.username, "sok");
});

test("refuses another bot's signature, edits and missing hashes", () => {
  assert.equal(verifyInitData(sign({ auth_date: String(now), user }, "999:OTHER"), token, now), null);
  const good = sign({ auth_date: String(now), user });
  assert.equal(verifyInitData(good.replace("%22id%22%3A42", "%22id%22%3A43"), token, now), null);
  assert.equal(verifyInitData(new URLSearchParams({ auth_date: String(now), user }).toString(), token, now), null);
  assert.equal(verifyInitData("", token, now), null);
});

test("refuses old initData and data without a user", () => {
  assert.equal(verifyInitData(sign({ auth_date: String(now - 2 * 86400), user }), token, now), null);
  assert.equal(verifyInitData(sign({ auth_date: String(now) }), token, now), null);
});
