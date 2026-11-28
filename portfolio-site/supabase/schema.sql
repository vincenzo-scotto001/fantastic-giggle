-- =============================================================================
-- Supabase schema for the portfolio site (CenzGPT chatbot + Council of Elders)
--
-- How to use: Supabase dashboard -> SQL Editor -> New query -> paste this whole
-- file -> Run. It is safe to run again: tables are only created if missing and
-- functions are replaced in place; elder points are never reset.
--
-- Everything here is only reachable with the server-side secret key (used by
-- the Vercel functions). Row Level Security is on with no policies, so the
-- public/publishable key can't read or write any of it.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Chatbot log (homepage "CenzGPT"). Column names match api/index_2.js.
-- -----------------------------------------------------------------------------
create table if not exists public."Questions_and_Answers" (
  id          bigint generated always as identity primary key,
  "Question"  text        not null,
  "Answer"    text,
  "Context"   text,
  "Datetime"  timestamptz not null default now()
);

create index if not exists questions_and_answers_datetime_idx
  on public."Questions_and_Answers" ("Datetime" desc);


-- -----------------------------------------------------------------------------
-- 2. Council of Elders leaderboard: one row per elder.
-- -----------------------------------------------------------------------------
create table if not exists public.council_elders (
  id        integer primary key,
  name      text        not null,
  points    integer     not null default 0 check (points >= 0),
  last_win  timestamptz
);

create index if not exists council_elders_points_idx
  on public.council_elders (points desc);


-- -----------------------------------------------------------------------------
-- 3. Council of Elders debate history: one row per finished debate.
--    The primary key is the debate id, so a debate can only be counted once.
-- -----------------------------------------------------------------------------
create table if not exists public.council_debates (
  id              uuid primary key,
  question        text        not null,
  participants    integer[]   not null,              -- elder ids, in speaking order
  transcript      jsonb       not null default '[]', -- [{ elder_id, content }]
  closings        jsonb       not null default '[]', -- [{ id, name, answer }]
  ballots         jsonb       not null default '[]', -- [{ round, voterId, voter, choiceId, choice, reason }]
  winner_id       integer,
  points_awarded  boolean     not null default false,
  created_at      timestamptz not null default now()
);

create index if not exists council_debates_created_at_idx
  on public.council_debates (created_at desc);


-- -----------------------------------------------------------------------------
-- 4. Rate limiting: fixed-window counters (keys hold hashed IPs, never raw IPs).
-- -----------------------------------------------------------------------------
create table if not exists public.rate_limits (
  key           text        not null,
  window_start  timestamptz not null,
  count         integer     not null default 0,
  primary key (key, window_start)
);


-- -----------------------------------------------------------------------------
-- Row Level Security: on, with no policies = no access except the secret key.
-- -----------------------------------------------------------------------------
alter table public."Questions_and_Answers" enable row level security;
alter table public.council_elders          enable row level security;
alter table public.council_debates         enable row level security;
alter table public.rate_limits             enable row level security;


-- -----------------------------------------------------------------------------
-- Function: count one request against a rate-limit window.
-- Returns the number of hits in the current window (including this one).
-- Called by api/_rate-limit.js.
-- -----------------------------------------------------------------------------
create or replace function public.rate_limit_hit(p_key text, p_window_seconds integer)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_window timestamptz :=
    to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_count integer;
begin
  insert into public.rate_limits as r (key, window_start, count)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set count = r.count + 1
  returning r.count into v_count;

  -- occasional cleanup of old windows
  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '2 days';
  end if;

  return v_count;
end;
$$;


-- -----------------------------------------------------------------------------
-- Function: save a finished debate and award the winner one point, atomically.
-- Returns true if a point was awarded, false if not (fallback vote, or this
-- debate id was already recorded). Called by api/_leaderboard.js.
-- -----------------------------------------------------------------------------
create or replace function public.council_record_debate(
  p_id            uuid,
  p_question      text,
  p_participants  integer[],
  p_transcript    jsonb,
  p_closings      jsonb,
  p_ballots       jsonb,
  p_winner_id     integer,
  p_winner_name   text,
  p_award         boolean
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_award    boolean := coalesce(p_award, false) and p_winner_id is not null;
  v_inserted uuid;
begin
  insert into public.council_debates
    (id, question, participants, transcript, closings, ballots, winner_id, points_awarded)
  values
    (p_id, p_question, p_participants,
     coalesce(p_transcript, '[]'::jsonb), coalesce(p_closings, '[]'::jsonb), coalesce(p_ballots, '[]'::jsonb),
     p_winner_id, v_award)
  on conflict (id) do nothing
  returning id into v_inserted;

  if v_inserted is null or not v_award then
    return false;
  end if;

  insert into public.council_elders as e (id, name, points, last_win)
  values (p_winner_id, coalesce(p_winner_name, 'Elder ' || p_winner_id), 1, now())
  on conflict (id) do update set points = e.points + 1, last_win = now();

  return true;
end;
$$;


-- -----------------------------------------------------------------------------
-- Only the server (secret key) may call these functions.
-- -----------------------------------------------------------------------------
revoke all on function public.rate_limit_hit(text, integer) from public, anon, authenticated;
revoke all on function public.council_record_debate(uuid, text, integer[], jsonb, jsonb, jsonb, integer, text, boolean)
  from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer) to service_role;
grant execute on function public.council_record_debate(uuid, text, integer[], jsonb, jsonb, jsonb, integer, text, boolean)
  to service_role;


-- -----------------------------------------------------------------------------
-- Seed the elders (generated from api/_elders.js - keep in sync).
-- Re-running updates names but never touches points.
-- -----------------------------------------------------------------------------
insert into public.council_elders (id, name) values
  (1, 'The Gambler'),
  (2, 'The Liar'),
  (3, 'The Contrarian'),
  (4, 'The Hoarder'),
  (5, 'The Conspiracy Theorist'),
  (6, 'The Hypochondriac'),
  (7, 'The Name-Dropper'),
  (8, 'The Doomsayer'),
  (9, 'The Peter Pan'),
  (10, 'The Adventurer'),
  (11, 'The Nurturer'),
  (12, 'The Analyst'),
  (13, 'The Visionary'),
  (14, 'The Perfectionist'),
  (15, 'The Diplomat'),
  (16, 'The Leader'),
  (17, 'The Entertainer'),
  (18, 'The Loyalist'),
  (19, 'The Free Spirit'),
  (20, 'The Protector'),
  (21, 'The Skeptic'),
  (22, 'The Optimist'),
  (23, 'The Achiever'),
  (24, 'The Philosopher'),
  (25, 'The Traditionalist'),
  (26, 'The Peacemaker'),
  (27, 'The Advocate'),
  (28, 'The Artisan'),
  (29, 'The Sage')
on conflict (id) do update set name = excluded.name;
