create table if not exists runs (
  id bigserial primary key,
  status text not null,
  summary text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create table if not exists findings (
  id bigserial primary key,
  run_id bigint references runs(id),
  service_id text not null,
  severity text not null,
  title text not null,
  detail text not null,
  fingerprint text not null unique,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
