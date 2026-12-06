-- Store reminders_function_url and reminders_cron_secret in Supabase Vault first.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('wordroom-reminder-email', '*/5 * * * *', $job$
  select net.http_post(
    url := endpoint.decrypted_secret,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-reminder-secret', credential.decrypted_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  )
  from vault.decrypted_secrets endpoint
  cross join vault.decrypted_secrets credential
  where endpoint.name = 'reminders_function_url'
    and credential.name = 'reminders_cron_secret';
$job$);
