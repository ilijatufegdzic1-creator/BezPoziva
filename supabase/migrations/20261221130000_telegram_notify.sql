-- Which of the salon's notifications also go out as Telegram messages. The
-- owner chooses on top of "Obaveštenja". The value holds one true/false per
-- kind the owner has touched; a kind that is missing follows the default in
-- the code (see src/lib/telegram-notify.ts), so an empty value means "as it
-- was before the choice existed" and the code already deployed is unaffected.

begin;

alter table public.site_settings
  add column if not exists telegram_notify jsonb not null default '{}'::jsonb;

commit;
