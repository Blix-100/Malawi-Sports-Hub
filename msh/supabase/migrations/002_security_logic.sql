-- Roles helpers, triggers, standings engine, leaderboard views, RLS and storage policies.
create or replace function has_role(r text) returns boolean language sql security definer stable set search_path = public as
$$ select exists (select 1 from user_roles ur join roles ro on ro.id = ur.role_id where ur.user_id = auth.uid() and ro.name = r) $$;
create or replace function is_admin() returns boolean language sql stable as $$ select has_role('admin') $$;
create or replace function is_editor() returns boolean language sql stable as $$ select has_role('admin') or has_role('editor') $$;
create or replace function is_scout() returns boolean language sql stable as $$ select has_role('scout') $$;

-- New auth user -> public.users + default 'user' role
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into users (id, email, display_name) values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)));
  insert into user_roles (user_id, role_id) select new.id, id from roles where name = 'user';
  return new; end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- updated_at / edited_by
create or replace function touch_row() returns trigger language plpgsql as $$
begin new.updated_at = now(); if auth.uid() is not null then new.edited_by = auth.uid(); end if; return new; end $$;

-- Audit log
create or replace function audit_row() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into audit_logs (actor_id, action, table_name, record_id, old_data, new_data)
  values (auth.uid(), tg_op, tg_table_name, coalesce(to_jsonb(new)->>'id', to_jsonb(old)->>'id'),
          case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old); end $$;

do $$ declare t text; begin
  foreach t in array array['governing_bodies','data_sources','competitions','competition_seasons','teams','team_logos','players','player_photos','player_videos','player_achievements','squads','coaches',
    'matches','match_events','player_match_statistics','team_match_statistics','transfers','news','broadcasts'] loop
    execute format('create trigger touch before update on %I for each row execute function touch_row()', t);
  end loop;
  foreach t in array array['sports','governing_bodies','data_sources','competitions','competition_seasons','competition_teams','teams','team_logos','players','player_private','player_photos','player_videos','player_achievements',
    'guardian_consents','squads','coaches','matches','match_events','player_match_statistics','team_match_statistics','transfers','news','broadcasts','scout_profiles','scout_observations','user_roles','notifications','settings'] loop
    execute format('create trigger audit after insert or update or delete on %I for each row execute function audit_row()', t);
  end loop; end $$;

-- Minors: derived from date of birth; photo/video consent must be backed by a guardian consent
create or replace function sync_minor() returns trigger language plpgsql security definer set search_path = public as $$
begin update players set is_minor = (new.date_of_birth is not null and new.date_of_birth > (current_date - interval '18 years')),
        birth_year = coalesce(extract(year from new.date_of_birth)::int, birth_year) where id = new.player_id; return new; end $$;
create trigger sync_minor after insert or update on player_private for each row execute function sync_minor();

create or replace function guard_media_consent() returns trigger language plpgsql as $$
declare minor boolean; ok boolean; col text := case tg_table_name when 'player_photos' then 'photo' else 'video' end;
begin
  if new.consent_status = 'granted' then
    select is_minor into minor from players where id = new.player_id;
    if minor then
      execute format('select exists (select 1 from guardian_consents where player_id = $1 and consent_%s and (expires_on is null or expires_on >= current_date))', col) into ok using new.player_id;
      if not ok then raise exception 'Guardian consent (%) is required before publishing media of a minor', col; end if;
    end if;
  end if; return new; end $$;
create trigger guard_photo before insert or update on player_photos for each row execute function guard_media_consent();
create trigger guard_video before insert or update on player_videos for each row execute function guard_media_consent();

-- Clean sheets in player statistics only apply to goalkeepers
create or replace function guard_stats() returns trigger language plpgsql as $$
begin
  if coalesce((new.stats->>'clean_sheet')::numeric, 0) > 0 and coalesce(new.position,'') <> 'GK' then
    raise exception 'clean_sheet can only be recorded for goalkeepers (position GK); use team statistics for team clean sheets'; end if;
  return new; end $$;
create trigger guard_stats before insert or update on player_match_statistics for each row execute function guard_stats();

-- Scouts cannot self-verify, self-approve or self-feature
create or replace function guard_scout() returns trigger language plpgsql as $$
begin
  if not is_editor() then
    if tg_table_name = 'scout_profiles' then new.is_verified := coalesce(old.is_verified, false);
    else new.is_approved := coalesce(old.is_approved, false); new.is_featured := coalesce(old.is_featured, false); end if;
  end if; return new; end $$;
create trigger guard_profile before insert or update on scout_profiles for each row execute function guard_scout();
create trigger guard_obs before insert or update on scout_observations for each row execute function guard_scout();

-- Standings engine (never combines seasons/competitions, so men's and women's stay separate)
create or replace function recompute_standings(p_season uuid) returns void language plpgsql security definer set search_path = public as $$
declare w int; d int; l int;
begin
  if auth.uid() is not null and not is_editor() then raise exception 'not allowed'; end if;
  select points_win, points_draw, points_loss into w, d, l from competition_seasons where id = p_season;
  delete from league_standings where season_id = p_season;
  insert into league_standings (season_id, team_id, played, won, drawn, lost, gf, ga, points, verification_status)
  select p_season, team_id, played, won, drawn, lost, gf, ga, won*w + drawn*d + lost*l, 'admin_entered'::verification_status from (
    select ct.team_id,
      count(m.id)::int played,
      (count(*) filter (where m.id is not null and coalesce(case when m.home_team_id = ct.team_id then m.home_score else m.away_score end,0) > coalesce(case when m.home_team_id = ct.team_id then m.away_score else m.home_score end,0)))::int won,
      (count(*) filter (where m.id is not null and m.home_score = m.away_score))::int drawn,
      (count(*) filter (where m.id is not null and coalesce(case when m.home_team_id = ct.team_id then m.home_score else m.away_score end,0) < coalesce(case when m.home_team_id = ct.team_id then m.away_score else m.home_score end,0)))::int lost,
      coalesce(sum(case when m.home_team_id = ct.team_id then m.home_score else m.away_score end),0)::int gf,
      coalesce(sum(case when m.home_team_id = ct.team_id then m.away_score else m.home_score end),0)::int ga
    from competition_teams ct
    left join matches m on m.season_id = p_season and m.status = 'finished' and ct.team_id in (m.home_team_id, m.away_team_id)
    where ct.season_id = p_season group by ct.team_id) s;
end $$;
create or replace function matches_standings_trigger() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE','DELETE') and old.season_id is not null then perform recompute_standings(old.season_id); end if;
  if tg_op in ('INSERT','UPDATE') and new.season_id is not null and (tg_op = 'INSERT' or new.season_id is distinct from old.season_id) then perform recompute_standings(new.season_id); end if;
  return coalesce(new, old); end $$;
create trigger matches_standings after insert or update or delete on matches for each row execute function matches_standings_trigger();

-- Leaderboard views: only finished matches with verified (official / admin_entered) statistics
create view v_player_stat_totals with (security_invoker = true) as
select pms.player_id, m.season_id, kv.key, sum(case when kv.value ~ '^-?[0-9]+(\.[0-9]+)?$' then kv.value::numeric else 0 end) as total
from player_match_statistics pms join matches m on m.id = pms.match_id and m.status = 'finished'
cross join lateral jsonb_each_text(pms.stats) kv
where pms.verification_status in ('official','admin_entered') group by pms.player_id, m.season_id, kv.key;
create view v_player_appearances with (security_invoker = true) as
select pms.player_id, m.season_id, count(*) filter (where pms.minutes > 0)::int appearances, sum(pms.minutes)::int minutes
from player_match_statistics pms join matches m on m.id = pms.match_id and m.status = 'finished'
where pms.verification_status in ('official','admin_entered') group by pms.player_id, m.season_id;
create view v_team_clean_sheets with (security_invoker = true) as
select m.season_id, t.team_id, count(*) filter (where t.clean_sheet)::int clean_sheets
from team_match_statistics t join matches m on m.id = t.match_id and m.status = 'finished' group by m.season_id, t.team_id;
create view fixtures with (security_invoker = true) as select * from matches where status in ('scheduled','postponed');

-- Realtime for live scores
alter publication supabase_realtime add table matches;
alter publication supabase_realtime add table match_events;

-- ===== Row Level Security =====
do $$ declare t text; begin
  -- public read (hides demo rows from the public), editor write, admin delete
  foreach t in array array['governing_bodies','competitions','competition_seasons','teams','team_logos','player_achievements','squads','coaches','matches','match_events',
    'player_match_statistics','team_match_statistics','league_standings','player_ratings','transfers'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "public read" on %I for select using (verification_status <> ''demo'' or is_editor())', t);
  end loop;
  foreach t in array array['governing_bodies','competitions','competition_seasons','teams','team_logos','player_achievements','squads','coaches','matches','match_events',
    'player_match_statistics','team_match_statistics','league_standings','player_ratings','transfers','players','player_photos','player_videos','news','broadcasts','data_sources',
    'sports','competition_teams'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "editor insert" on %I for insert with check (is_editor())', t);
    execute format('create policy "editor update" on %I for update using (is_editor()) with check (is_editor())', t);
    execute format('create policy "admin delete" on %I for delete using (is_admin())', t);
  end loop;
  foreach t in array array['sports','competition_teams'] loop execute format('create policy "public read" on %I for select using (true)', t); end loop;
end $$;
create policy "public read" on data_sources for select using (is_active or is_editor());

create policy "public read" on players for select using (is_editor() or (is_active and verification_status <> 'demo' and
  (not is_minor or exists (select 1 from guardian_consents g where g.player_id = players.id and g.consent_data and (g.expires_on is null or g.expires_on >= current_date)))));
create policy "public read" on player_photos for select using (is_editor() or (consent_status = 'granted' and verification_status <> 'demo'));
create policy "public read" on player_videos for select using (is_editor() or (consent_status = 'granted' and verification_status <> 'demo'));
create policy "public read" on news for select using (is_editor() or (status = 'published' and published_at <= now()));
create policy "public read" on broadcasts for select using (is_editor() or is_published);

alter table player_private enable row level security;
create policy "editor all" on player_private for all using (is_editor()) with check (is_editor());
alter table guardian_consents enable row level security;
create policy "editor all" on guardian_consents for all using (is_editor()) with check (is_editor());

alter table users enable row level security;
create policy "self or admin read" on users for select using (id = auth.uid() or is_admin());
create policy "self or admin update" on users for update using (id = auth.uid() or is_admin()) with check (id = auth.uid() or is_admin());
alter table roles enable row level security; alter table permissions enable row level security; alter table role_permissions enable row level security;
create policy "read" on roles for select using (auth.uid() is not null); create policy "admin write" on roles for all using (is_admin()) with check (is_admin());
create policy "read" on permissions for select using (auth.uid() is not null); create policy "admin write" on permissions for all using (is_admin()) with check (is_admin());
create policy "read" on role_permissions for select using (auth.uid() is not null); create policy "admin write" on role_permissions for all using (is_admin()) with check (is_admin());
alter table user_roles enable row level security;
create policy "own or admin read" on user_roles for select using (user_id = auth.uid() or is_admin());
create policy "admin write" on user_roles for all using (is_admin()) with check (is_admin());

alter table notifications enable row level security;
create policy "read own or broadcast" on notifications for select using (user_id is null or user_id = auth.uid() or is_editor());
create policy "editor insert" on notifications for insert with check (is_editor());
create policy "mark own read" on notifications for update using (user_id = auth.uid() or is_editor());
create policy "admin delete" on notifications for delete using (is_admin());
alter table audit_logs enable row level security; create policy "admin read" on audit_logs for select using (is_admin());
alter table settings enable row level security;
create policy "public read" on settings for select using (true); create policy "admin write" on settings for all using (is_admin()) with check (is_admin());
alter table api_rate_limits enable row level security;  -- no policies: service role only
alter table player_rating_history enable row level security;
create policy "public read" on player_rating_history for select using (true);
create policy "editor write" on player_rating_history for all using (is_editor()) with check (is_editor());

alter table scout_profiles enable row level security;
create policy "read" on scout_profiles for select using (is_verified or user_id = auth.uid() or is_editor());
create policy "own insert" on scout_profiles for insert with check (user_id = auth.uid() and is_scout());
create policy "own or editor update" on scout_profiles for update using (user_id = auth.uid() or is_editor());
create policy "admin delete" on scout_profiles for delete using (is_admin());
alter table scout_observations enable row level security;
create policy "read" on scout_observations for select using (is_approved or is_editor() or exists (select 1 from scout_profiles s where s.id = scout_id and s.user_id = auth.uid()));
create policy "verified scout insert" on scout_observations for insert with check (exists (select 1 from scout_profiles s where s.id = scout_id and s.user_id = auth.uid() and s.is_verified));
create policy "own or editor update" on scout_observations for update using (is_editor() or exists (select 1 from scout_profiles s where s.id = scout_id and s.user_id = auth.uid()));
create policy "admin delete" on scout_observations for delete using (is_admin());

-- ===== Storage =====
insert into storage.buckets (id, name, public) values ('logos','logos',true), ('player-photos','player-photos',false), ('player-videos','player-videos',false), ('documents','documents',false) on conflict (id) do nothing;
create policy "logos public read" on storage.objects for select using (bucket_id = 'logos');
create policy "logos editor write" on storage.objects for all using (bucket_id = 'logos' and is_editor()) with check (bucket_id = 'logos' and is_editor());
create policy "photos read consented" on storage.objects for select using (bucket_id = 'player-photos' and (is_editor() or exists (select 1 from player_photos p where p.storage_path = name and p.consent_status = 'granted')));
create policy "photos editor write" on storage.objects for all using (bucket_id = 'player-photos' and is_editor()) with check (bucket_id = 'player-photos' and is_editor());
create policy "videos read consented" on storage.objects for select using (bucket_id = 'player-videos' and (is_editor() or exists (select 1 from player_videos p where p.storage_path = name and p.consent_status = 'granted')));
create policy "videos editor write" on storage.objects for all using (bucket_id = 'player-videos' and is_editor()) with check (bucket_id = 'player-videos' and is_editor());
create policy "documents editor only" on storage.objects for all using (bucket_id = 'documents' and is_editor()) with check (bucket_id = 'documents' and is_editor());
