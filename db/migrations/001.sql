create table if not exists rooms (
  id text primary key,
  owner_hash text not null,
  branch integer not null default 0,
  created timestamptz not null default now()
);
create table if not exists events (
  room text not null references rooms (id) on delete cascade,
  branch integer not null,
  n integer not null check (n > 0),
  body jsonb not null,
  primary key (room, branch, n)
);
