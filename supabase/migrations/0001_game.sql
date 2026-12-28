-- شەڕی قەڵاکان: players, saved progress, online matches.  Run once in the Supabase SQL editor.
-- Before running: Authentication > Sign In / Providers > turn on "Anonymous sign-ins".

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'یاریزان' check (char_length(btrim(name)) between 1 and 14 and name !~ '[<>[:cntrl:]]'),
  avatar text not null default 'shmsher' check (avatar ~ '^[a-z]{2,20}$'),
  rating int not null default 0 check (rating >= 0),
  wins int not null default 0,
  losses int not null default 0,
  created_at timestamptz not null default now()
);
create index profiles_rating on public.profiles (rating desc, wins desc);

create table public.saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 60000),
  updated_at timestamptz not null default now()
);

create table public.matches (
  id text primary key check (id ~ '^[a-z0-9]{4,12}$'),
  host uuid references auth.users(id) on delete set null,
  guest uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  host_r smallint check (host_r between -1 and 1),
  guest_r smallint check (guest_r between -1 and 1),
  reported_at timestamptz,
  settled boolean not null default false
);
create index matches_open on public.matches (reported_at) where not settled;

alter table public.profiles enable row level security;
alter table public.saves enable row level security;
alter table public.matches enable row level security;   -- no policies: only the functions below touch it

-- Everyone signed in sees names and ratings; a player changes only their own name and avatar.
create policy "read profiles" on public.profiles for select to authenticated using (true);
create policy "own profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "read own save" on public.saves for select to authenticated using (user_id = (select auth.uid()));
create policy "add own save" on public.saves for insert to authenticated with check (user_id = (select auth.uid()));
create policy "change own save" on public.saves for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.profiles, public.saves, public.matches from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (name, avatar) on public.profiles to authenticated;
grant select, insert, update on public.saves to authenticated;

-- A profile for every new player.
create function public.new_player() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles (id) values (new.id) on conflict do nothing; return new; end $$;
create trigger new_player after insert on auth.users for each row execute function public.new_player();
insert into public.profiles (id) select id from auth.users on conflict do nothing;

-- Both players sign in to the match they are about to play.
create function public.join_match(p_id text, p_role text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in first'; end if;
  if p_role not in ('h','g') then raise exception 'bad role'; end if;
  if (select count(*) from public.matches where (host = me or guest = me) and created_at > now() - interval '1 hour') > 60 then raise exception 'too many matches'; end if;
  insert into public.matches (id, host, guest) values (p_id, case when p_role = 'h' then me end, case when p_role = 'g' then me end)
  on conflict (id) do update set host = coalesce(public.matches.host, excluded.host), guest = coalesce(public.matches.guest, excluded.guest)
    where not public.matches.settled and public.matches.created_at > now() - interval '2 minutes';
end $$;

-- p_win is the host's result: 1, 0 or -1.
create function public.settle_match(p_id text, p_win int) returns void language plpgsql security definer set search_path = '' as $$
declare m public.matches;
begin
  update public.matches set settled = true where id = p_id and not settled returning * into m;
  if not found or m.host is null or m.guest is null or m.host = m.guest or p_win = 0 then return; end if;
  update public.profiles set rating = rating + 30, wins = wins + 1 where id = case when p_win > 0 then m.host else m.guest end;
  update public.profiles set rating = greatest(0, rating - 20), losses = losses + 1 where id = case when p_win > 0 then m.guest else m.host end;
end $$;

-- Each player reports their own result. A loss counts at once; a win needs the other side to agree,
-- or to stay silent for two minutes. Two claimed wins change nothing.
create function public.report_match(p_id text, p_r int) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); m public.matches; mine int;
begin
  if me is null or p_r not in (-1, 0, 1) then raise exception 'bad report'; end if;
  select * into m from public.matches where id = p_id for update;
  if not found or m.settled or m.host is null or m.guest is null or me not in (m.host, m.guest) then return; end if;
  if me = m.host and m.host_r is null then m.host_r := p_r; elsif me = m.guest and m.guest_r is null then m.guest_r := p_r; else return; end if;
  update public.matches set host_r = m.host_r, guest_r = m.guest_r, reported_at = coalesce(reported_at, now()) where id = p_id;
  mine := case when me = m.host then p_r else -p_r end;
  if p_r = -1 then perform public.settle_match(p_id, mine);
  elsif m.host_r is not null and m.guest_r is not null then perform public.settle_match(p_id, case when m.host_r = -m.guest_r then m.host_r else 0 end);
  end if;
end $$;

-- The table of best players; also closes matches whose loser never reported.
create function public.top_players(p_n int default 50) returns table (place bigint, name text, avatar text, rating int, wins int, me boolean)
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  for r in select m.id, coalesce(m.host_r, -m.guest_r) as w from public.matches m where not m.settled and m.reported_at < now() - interval '2 minutes' limit 50 for update skip locked loop
    perform public.settle_match(r.id, r.w);
  end loop;
  return query with t as (select row_number() over (order by p.rating desc, p.wins desc, p.created_at) as pl, p.* from public.profiles p where p.wins + p.losses > 0)
    select t.pl, t.name, t.avatar, t.rating, t.wins, t.id = auth.uid() from t where t.pl <= least(greatest(p_n, 1), 100) or t.id = auth.uid() order by t.pl;
end $$;

-- App Store and Google Play both ask for account deletion inside the app.
create function public.delete_account() returns void language sql security definer set search_path = '' as $$ delete from auth.users where id = auth.uid() $$;

revoke execute on function public.new_player(), public.settle_match(text, int), public.join_match(text, text), public.report_match(text, int), public.top_players(int), public.delete_account() from public, anon, authenticated;
grant execute on function public.join_match(text, text), public.report_match(text, int), public.top_players(int), public.delete_account() to authenticated;

-- Live play: only signed-in players, and only on the game's own channels.
create policy "game channels: listen" on realtime.messages for select to authenticated
  using (realtime.messages.extension in ('broadcast','presence') and (select realtime.topic()) ~ '^(lobby|m-[a-z0-9]{4,12})$');
create policy "game channels: send" on realtime.messages for insert to authenticated
  with check (realtime.messages.extension in ('broadcast','presence') and (select realtime.topic()) ~ '^(lobby|m-[a-z0-9]{4,12})$');
