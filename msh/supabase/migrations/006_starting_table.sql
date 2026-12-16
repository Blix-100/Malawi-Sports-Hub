-- Mid-season start: enter each team's table row as it stood before you began entering matches here.
-- The league table = these starting rows + every finished match entered in the app (rebuilt automatically).
create table if not exists standings_adjustments (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references competition_seasons on delete cascade,
  team_id uuid not null references teams on delete cascade,
  played int not null default 0, won int not null default 0, drawn int not null default 0, lost int not null default 0,
  gf int not null default 0, ga int not null default 0,
  points_adjust int not null default 0,   -- e.g. -3 for a points deduction (use 0 normally)
  note text, created_at timestamptz default now(),
  unique (season_id, team_id), check (played = won + drawn + lost));
alter table standings_adjustments enable row level security;
create policy "editor all" on standings_adjustments for all using (is_editor()) with check (is_editor());
create trigger audit after insert or update or delete on standings_adjustments for each row execute function audit_row();
grant select, insert, update, delete on standings_adjustments to authenticated;

create or replace function recompute_standings(p_season uuid) returns void language plpgsql security definer set search_path = public as $$
declare w int; d int; l int;
begin
  if auth.uid() is not null and not is_editor() then raise exception 'not allowed'; end if;
  select points_win, points_draw, points_loss into w, d, l from competition_seasons where id = p_season;
  delete from league_standings where season_id = p_season;
  insert into league_standings (season_id, team_id, played, won, drawn, lost, gf, ga, points, verification_status)
  select p_season, team_id, played, won, drawn, lost, gf, ga, won*w + drawn*d + lost*l + padj, 'admin_entered'::verification_status from (
    select ct.team_id,
      (count(m.id) + coalesce(max(a.played),0))::int played,
      ((count(*) filter (where m.id is not null and coalesce(case when m.home_team_id = ct.team_id then m.home_score else m.away_score end,0) > coalesce(case when m.home_team_id = ct.team_id then m.away_score else m.home_score end,0))) + coalesce(max(a.won),0))::int won,
      ((count(*) filter (where m.id is not null and m.home_score = m.away_score)) + coalesce(max(a.drawn),0))::int drawn,
      ((count(*) filter (where m.id is not null and coalesce(case when m.home_team_id = ct.team_id then m.home_score else m.away_score end,0) < coalesce(case when m.home_team_id = ct.team_id then m.away_score else m.home_score end,0))) + coalesce(max(a.lost),0))::int lost,
      (coalesce(sum(case when m.home_team_id = ct.team_id then m.home_score else m.away_score end),0) + coalesce(max(a.gf),0))::int gf,
      (coalesce(sum(case when m.home_team_id = ct.team_id then m.away_score else m.home_score end),0) + coalesce(max(a.ga),0))::int ga,
      coalesce(max(a.points_adjust),0)::int padj
    from competition_teams ct
    left join matches m on m.season_id = p_season and m.status = 'finished' and ct.team_id in (m.home_team_id, m.away_team_id)
    left join standings_adjustments a on a.season_id = p_season and a.team_id = ct.team_id
    where ct.season_id = p_season group by ct.team_id) s;
end $$;

create or replace function adjustments_trigger() returns trigger language plpgsql security definer set search_path = public as $$
begin perform recompute_standings(coalesce(new.season_id, old.season_id)); return coalesce(new, old); end $$;
create trigger adj_standings after insert or update or delete on standings_adjustments for each row execute function adjustments_trigger();
