-- „Pravila zakazivanja“: how a salon's day fills up for clients who book
-- online, how late and how far ahead they can book, and until when they can
-- cancel or change an appointment through its link. The defaults are how
-- every salon has worked until now, so nothing changes until one chooses.
--
-- Also the salon's Instagram profile and its Google review link.

begin;

alter table public.site_settings
  add column if not exists slot_step_minutes smallint not null default 30,
  add column if not exists slot_after boolean not null default false,
  add column if not exists slot_before boolean not null default false,
  add column if not exists slot_short_gaps boolean not null default true,
  add column if not exists slot_only_adjacent boolean not null default false,
  add column if not exists slot_buffer_minutes smallint not null default 0,
  add column if not exists min_notice_minutes smallint not null default 0,
  add column if not exists booking_horizon text not null default '2m',
  add column if not exists cancel_notice_minutes smallint not null default 0,
  add column if not exists instagram_url text not null default '',
  add column if not exists google_review_url text not null default '';

alter table public.site_settings
  drop constraint if exists site_settings_slot_rules_check,
  drop constraint if exists site_settings_links_check;

-- The same choices as in src/lib/slot-rules.ts.
alter table public.site_settings
  add constraint site_settings_slot_rules_check check (
    slot_step_minutes in (15, 30, 60)
    and slot_buffer_minutes in (0, 5, 10, 15)
    and min_notice_minutes in (0, 60, 120, 240, 1440)
    and booking_horizon in ('2w', '1m', '2m', '3m')
    and cancel_notice_minutes in (0, 120, 720, 1440)
  ),
  add constraint site_settings_links_check check (
    length(instagram_url) <= 500 and length(google_review_url) <= 500
  );

commit;
