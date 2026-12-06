import assert from "node:assert/strict";
import { test } from "node:test";
import { deliverReminder } from "../supabase/functions/send-reminders/email.mjs";

const recipient = "owner@example.test";
const delivery = { user_id: "owner-id", local_day: "2026-12-06", recipient, due_count: 7 };
const config = { testRecipient: recipient, apiKey: "test", appUrl: "https://wordroom.example", from: "Wordroom <onboarding@resend.dev>" };

test("email contains the review link and reuses the same payload and key on retries", async () => {
  const requests = [];
  const provider = async (url, request) => {
    requests.push({ url, headers: request.headers, body: request.body });
    return Response.json({ id: "msg-test" });
  };
  assert.deepEqual(await deliverReminder(delivery, config, provider), { status: "sent", provider_id: "msg-test", last_error: null });
  await deliverReminder({ ...delivery, attempt: 2 }, config, provider);
  assert.deepEqual(requests[0], requests[1]);
  assert.equal(requests[0].headers["Idempotency-Key"], "review/owner-id/2026-12-06");
  const message = JSON.parse(requests[0].body);
  assert.deepEqual(message.to, [recipient]);
  assert.match(message.text, /7 thẻ/);
  assert.match(message.text, /https:\/\/wordroom\.example\/\?view=review/);
});

test("transient problems retry and permanent errors stop sending", async () => {
  assert.equal((await deliverReminder(delivery, config, async () => Response.json({}, { status: 429 }))).status, "retry");
  assert.equal((await deliverReminder(delivery, config, async () => Response.json({}, { status: 403 }))).status, "failed");
  assert.equal((await deliverReminder(delivery, config, async () => { throw Error("offline"); })).status, "retry");
  assert.equal((await deliverReminder(delivery, { ...config, testRecipient: "other@example.test" }, () => assert.fail("should not call provider"))).status, "failed");
});
