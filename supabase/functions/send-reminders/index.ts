import { createClient } from "npm:@supabase/supabase-js@2";
import { timingSafeEqual } from "node:crypto";
import { deliverReminder } from "./email.mjs";

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const expected = Deno.env.get("REMINDER_CRON_SECRET");
  const provided = request.headers.get("x-reminder-secret");
  const encoder = new TextEncoder();
  if (!expected || !provided || !timingSafeEqual(
    new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(expected))),
    new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(provided))),
  )) {
    return new Response(null, { status: 401 });
  }

  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const appUrl = Deno.env.get("WORDROOM_APP_URL");
  const from = Deno.env.get("REMINDER_FROM") || "Wordroom <onboarding@resend.dev>";
  const testRecipient = Deno.env.get("RESEND_TEST_RECIPIENT");
  const senderUsesTestDomain = /@resend\.dev\b/i.test(from);
  if (!url || !key || !apiKey || !appUrl?.startsWith("https://") || (senderUsesTestDomain && !testRecipient)) {
    console.error("Missing Wordroom reminder configuration");
    return new Response(null, { status: 503 });
  }

  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.rpc("claim_reminders");
  if (error) {
    console.error("Could not claim reminders", error.code);
    return new Response(null, { status: 503 });
  }

  let writeFailed = false;
  for (const delivery of data ?? []) {
    const result = await deliverReminder(delivery, { apiKey, appUrl, from, testRecipient });
    const { error: updateError } = await supabase.from("reminder_deliveries").update(result)
      .eq("user_id", delivery.user_id).eq("local_day", delivery.local_day).eq("attempt", delivery.attempt);
    if (updateError) {
      writeFailed = true;
      console.error("Could not record reminder outcome", updateError.code);
    } else if (result.status !== "sent") {
      console.warn("Reminder outcome", result.last_error);
    }
  }

  return Response.json({ processed: data?.length ?? 0 }, { status: writeFailed ? 503 : 200 });
});
