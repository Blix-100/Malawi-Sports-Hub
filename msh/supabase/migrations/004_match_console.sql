-- Match-day console: reporter role, assignments, atomic live-match actions (goal+assist, cards, substitutions, clock, undo).
insert into roles (name, description) values ('reporter','Match reporter: updates only the matches assigned to them') on conflict do nothing;
insert into permissions (key, description) values ('report_matches','Update assigned live matches') on conflict do nothing;
insert into role_permissions select r.id, p.id from roles r, permissions p where r.name = 'reporter' and p.key = 'report_matches' on conflict do nothing;

-- Columns the console needs (also fixes missing created_at used for ordering)
alter table match_events add column if not exists created_at timestamptz not null default now();
alter table match_events add column if not exists player_out_id uuid references players;   -- substitutions: player_id = coming on, player_out_id = going off
alter table match_events add column if not exists points int not null default 1;            -- basketball baskets (1-3); 1 for goals
alter table squads add column if not exists created_at timestamptz not null default now();
alter table matches add column if not exists clock_started_at timestamptz;                  -- visitors' minute is calculated from this
alter table matches add column if not exists clock_offset int not null default 0;           -- 0 in the first half, 45 in the second

create table if not exists match_assignments (id uuid primary key default gen_random_uuid(), match_id uuid not null references matches on delete cascade, user_id uuid not null references auth.users on delete cascade, created_at timestamptz default now(), unique (match_id, user_id));
alter table match_assignments enable row level security;
create policy "own or editor read" on match_assignments for select using (user_id = auth.uid() or is_editor());
create policy "editor write" on match_assignments for all using (is_editor()) with check (is_editor());
create trigger audit after insert or update or delete on match_assignments for each row execute function audit_row();

create or replace function is_reporter() returns boolean language sql stable as $$ select has_role('reporter') $$;
create or replace function can_report(p_match uuid) returns boolean language sql security definer stable set search_path = public as
$$ select is_editor() or (has_role('reporter') and exists (select 1 from match_assignments a where a.match_id = p_match and a.user_id = auth.uid())) $$;

create or replace function match_lock(p_match uuid) returns matches language plpgsql security definer set search_path = public as $$
declare m matches; begin
  if not can_report(p_match) then raise exception 'You are not assigned to this match'; end if;
  select * into m from matches where id = p_match for update;
  if not found then raise exception 'Match not found'; end if;
  if m.status in ('finished','cancelled') and not is_editor() then raise exception 'This match is closed. Ask an editor to change it.'; end if;
  return m; end $$;

create or replace function match_start(p_match uuid) returns matches language plpgsql security definer set search_path = public as $$
declare m matches; begin m := match_lock(p_match);
  update matches set status = 'live', clock_started_at = now(), clock_offset = 0, minute = 1, home_score = coalesce(home_score,0), away_score = coalesce(away_score,0) where id = p_match returning * into m; return m; end $$;
create or replace function match_halftime(p_match uuid) returns matches language plpgsql security definer set search_path = public as $$
declare m matches; begin m := match_lock(p_match);
  update matches set status = 'halftime', clock_started_at = null, minute = 45 where id = p_match returning * into m; return m; end $$;
create or replace function match_second_half(p_match uuid) returns matches language plpgsql security definer set search_path = public as $$
declare m matches; begin m := match_lock(p_match);
  update matches set status = 'live', clock_started_at = now(), clock_offset = 45, minute = 46 where id = p_match returning * into m; return m; end $$;
create or replace function match_finish(p_match uuid) returns matches language plpgsql security definer set search_path = public as $$
declare m matches; begin m := match_lock(p_match);
  update matches set status = 'finished', clock_started_at = null, minute = null, home_score = coalesce(home_score,0), away_score = coalesce(away_score,0) where id = p_match returning * into m; return m; end $$;
-- Correct the running clock, e.g. match_set_clock(id, 63) makes it 63'
create or replace function match_set_clock(p_match uuid, p_minute int) returns matches language plpgsql security definer set search_path = public as $$
declare m matches; begin m := match_lock(p_match);
  update matches set clock_started_at = now(), clock_offset = greatest(p_minute - 1, 0), minute = p_minute where id = p_match returning * into m; return m; end $$;

-- Goal: records scorer (+ optional assist) and updates the score in ONE transaction. Own goals credit the opponent.
create or replace function match_goal(p_match uuid, p_team uuid, p_player uuid default null, p_assist uuid default null, p_minute int default null, p_type text default 'goal', p_points int default 1)
returns uuid language plpgsql security definer set search_path = public as $$
declare m matches; benef uuid; ev uuid; pts int := 1; begin
  m := match_lock(p_match);
  if m.status not in ('live','halftime') and not is_editor() then raise exception 'Start the match first'; end if;
  if p_team not in (m.home_team_id, m.away_team_id) then raise exception 'That team is not playing in this match'; end if;
  if p_type not in ('goal','penalty_goal','own_goal','basket') then raise exception 'Invalid goal type'; end if;
  if p_type = 'basket' then pts := least(greatest(coalesce(p_points,1),1),3); end if;
  benef := case when p_type = 'own_goal' then (case when p_team = m.home_team_id then m.away_team_id else m.home_team_id end) else p_team end;
  insert into match_events (match_id, team_id, player_id, assist_player_id, event_type, minute, points, verification_status, source_name)
    values (p_match, p_team, p_player, p_assist, p_type, p_minute, pts, 'admin_entered', 'Match console') returning id into ev;
  update matches set home_score = coalesce(home_score,0) + case when benef = home_team_id then pts else 0 end,
                     away_score = coalesce(away_score,0) + case when benef = away_team_id then pts else 0 end where id = p_match;
  return ev; end $$;

create or replace function match_event(p_match uuid, p_team uuid, p_player uuid, p_type text, p_minute int default null, p_detail text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare m matches; ev uuid; begin
  m := match_lock(p_match);
  if p_type not in ('yellow_card','red_card','penalty_missed','timeout','other') then raise exception 'Invalid event type'; end if;
  if p_team not in (m.home_team_id, m.away_team_id) then raise exception 'That team is not playing in this match'; end if;
  insert into match_events (match_id, team_id, player_id, event_type, minute, detail, verification_status, source_name)
    values (p_match, p_team, p_player, p_type, p_minute, p_detail, 'admin_entered', 'Match console') returning id into ev;
  return ev; end $$;

create or replace function match_sub(p_match uuid, p_team uuid, p_in uuid, p_out uuid, p_minute int default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare m matches; ev uuid; begin
  m := match_lock(p_match);
  if p_team not in (m.home_team_id, m.away_team_id) then raise exception 'That team is not playing in this match'; end if;
  if p_in is null or p_out is null or p_in = p_out then raise exception 'Choose two different players'; end if;
  insert into match_events (match_id, team_id, player_id, player_out_id, event_type, minute, verification_status, source_name)
    values (p_match, p_team, p_in, p_out, 'substitution', p_minute, 'admin_entered', 'Match console') returning id into ev;
  return ev; end $$;

-- Undo the most recent event (reverses the score if it was a goal)
create or replace function match_undo(p_match uuid) returns text language plpgsql security definer set search_path = public as $$
declare m matches; e match_events; benef uuid; begin
  m := match_lock(p_match);
  select * into e from match_events where match_id = p_match order by created_at desc, id desc limit 1;
  if not found then raise exception 'Nothing to undo'; end if;
  if e.event_type in ('goal','penalty_goal','own_goal','basket') then
    benef := case when e.event_type = 'own_goal' then (case when e.team_id = m.home_team_id then m.away_team_id else m.home_team_id end) else e.team_id end;
    update matches set home_score = greatest(coalesce(home_score,0) - case when benef = home_team_id then e.points else 0 end, 0),
                       away_score = greatest(coalesce(away_score,0) - case when benef = away_team_id then e.points else 0 end, 0) where id = p_match;
  end if;
  delete from match_events where id = e.id; return e.event_type; end $$;

revoke all on function match_start(uuid), match_halftime(uuid), match_second_half(uuid), match_finish(uuid), match_set_clock(uuid,int), match_goal(uuid,uuid,uuid,uuid,int,text,int),
  match_event(uuid,uuid,uuid,text,int,text), match_sub(uuid,uuid,uuid,uuid,int), match_undo(uuid), match_lock(uuid) from public, anon;
grant execute on function match_start(uuid), match_halftime(uuid), match_second_half(uuid), match_finish(uuid), match_set_clock(uuid,int), match_goal(uuid,uuid,uuid,uuid,int,text,int),
  match_event(uuid,uuid,uuid,text,int,text), match_sub(uuid,uuid,uuid,uuid,int), match_undo(uuid) to authenticated;
