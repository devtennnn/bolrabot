import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSignature, signPayload, verifySignature } from "../src/lib/khqrpay";

const secret = "whsec_test_123";
const body = JSON.stringify({ id: "evt_1", type: "payment.completed" });
const now = 1_760_000_000;

test("accepts a correctly signed body", () => {
  const h = `t=${now},v1=${signPayload(secret, now, body)}`;
  assert.deepEqual(verifySignature(body, h, secret, now), { ok: true });
});

test("accepts when any of several v1 signatures matches (secret rotation)", () => {
  const h = `t=${now},v1=${"0".repeat(64)},v1=${signPayload(secret, now, body)}`;
  assert.equal(verifySignature(body, h, secret, now).ok, true);
});

test("rejects a modified body", () => {
  const h = `t=${now},v1=${signPayload(secret, now, body)}`;
  assert.equal(verifySignature(body + " ", h, secret, now).ok, false);
});

test("rejects the wrong secret", () => {
  const h = `t=${now},v1=${signPayload("whsec_other", now, body)}`;
  assert.deepEqual(verifySignature(body, h, secret, now), { ok: false, status: 400, error: "bad_signature" });
});

test("rejects old timestamps (replay)", () => {
  const t = now - 301;
  const h = `t=${t},v1=${signPayload(secret, t, body)}`;
  assert.equal(verifySignature(body, h, secret, now).error, "timestamp_out_of_range");
});

test("refuses everything while the secret is not configured", () => {
  const h = `t=${now},v1=${signPayload("", now, body)}`;
  assert.equal(verifySignature(body, h, "", now).status, 500);
});

test("parses and rejects malformed headers", () => {
  assert.equal(parseSignature(null), null);
  assert.equal(parseSignature("t=abc,v1=xyz"), null);
  assert.equal(parseSignature(`v1=${"a".repeat(64)}`), null);
  assert.deepEqual(parseSignature(`t=5,v1=${"A".repeat(64)}`), { t: 5, v1: ["a".repeat(64)] });
});
