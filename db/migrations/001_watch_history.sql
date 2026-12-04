-- Watch history ("continue watching"), stored in Prisma Postgres.
create table if not exists watch_history (
  id bigint generated always as identity primary key,
  telegram_id bigint not null,
  title_id text not null,
  episode_id text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_watch_history_user on watch_history (telegram_id, created_at desc);
