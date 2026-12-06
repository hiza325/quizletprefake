export async function deliverReminder(delivery, config, fetchEmail = fetch) {
  const { user_id, local_day, recipient, due_count } = delivery;
  if (config.testRecipient && recipient.toLowerCase() !== config.testRecipient.toLowerCase()) {
    return { status: "failed", last_error: "recipient_does_not_match_resend_test_account" };
  }
  const dueLink = new URL("/?view=review", config.appUrl).href;
  const safeLink = dueLink.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
  const summary = `Bạn có ${due_count} thẻ từ vựng đến hạn ôn.`;
  try {
    const response = await fetchEmail("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `review/${user_id}/${local_day}`,
      },
      body: JSON.stringify({
        from: config.from,
        to: [recipient],
        subject: "Đến giờ ôn từ vựng · Wordroom",
        text: `${summary}\nÔn hôm nay: ${dueLink}\n\nBạn có thể tắt nhắc ôn trong phần Cài đặt của Wordroom.`,
        html: `<p>${summary}</p><p><a href="${safeLink}">Ôn hôm nay</a></p><p>Bạn có thể tắt nhắc ôn trong phần Cài đặt của Wordroom.</p>`,
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      const retryable = response.status === 408 ||
        (response.status === 409 && error.name === "concurrent_idempotent_requests") ||
        response.status === 429 || response.status >= 500;
      return { status: retryable ? "retry" : "failed", last_error: `resend_http_${response.status}` };
    }
    const result = await response.json();
    return typeof result.id === "string"
      ? { status: "sent", provider_id: result.id, last_error: null }
      : { status: "retry", last_error: "resend_missing_id" };
  } catch {
    return { status: "retry", last_error: "resend_unreachable" };
  }
}
