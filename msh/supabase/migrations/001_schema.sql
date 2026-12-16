-- Malawi Sports Hub: schema (Phase 1-7). Run migrations in order: 001, 002, 003.
create extension if not exists pgcrypto;
do $$ begin create type verification_status as enum ('official','admin_entered','unverified','demo');
exception when duplicate_object then null; end $$;

create or replace function slugify(t text) returns text language sql immutable as
$$ select trim(both '-' from regexp_replace(lower(coalesce(t,'')),'[^a-z0-9]+','-','g')) $$;

-- Reference
create table sports (id uuid primary key default gen_random_uuid(), slug text unique not null, name text not null, created_at timestamptz default now());
create table governing_bodies (id uuid primary key default gen_random_uuid(), slug text unique not null, name text not null, sport_id uuid references sports, country text default 'Malawi', website text, notes text, logo_url text, is_active boolean default true, created_at timestamptz default now());
create table data_sources (id uuid primary key default gen_random_uuid(), name text not null, category text not null, url text unique not null, is_official boolean default false, notes text, link_http_status int, link_checked_at timestamptz, is_active boolean default true, created_at timestamptz default now());

create table competitions (
  id uuid primary key default gen_random_uuid(), slug text unique not null, name text not null,
  sport_id uuid not null references sports, gender text not null default 'unspecified' check (gender in ('men','women','mixed','unspecified')),
  country text default 'Malawi', tier int, region text, governing_body_id uuid references governing_bodies,
  logo_url text, description text, official_url text, is_active boolean default true, is_archived boolean default false,
  created_at timestamptz default now(), unique (name, sport_id, gender));
create table competition_seasons (
  id uuid primary key default gen_random_uuid(), competition_id uuid not null references competitions on delete cascade,
  label text not null, start_date date, end_date date, is_current boolean default false,
  points_win int default 3, points_draw int default 1, points_loss int default 0,
  created_at timestamptz default now(), unique (competition_id, label));

create table teams (
  id uuid primary key default gen_random_uuid(), slug text unique not null, name text not null, short_name text, aliases text[] default '{}',
  sport_id uuid not null references sports, gender text not null default 'unspecified' check (gender in ('men','women','mixed','unspecified')),
  is_national_team boolean default false, city text, location text, stadium text, founded_year int, description text, history text,
  website text, social jsonb default '{}', logo_url text, banner_url text, is_featured boolean default false, is_active boolean default true,
  created_at timestamptz default now(), unique (name, sport_id, gender));
create table competition_teams (id uuid primary key default gen_random_uuid(), season_id uuid not null references competition_seasons on delete cascade, team_id uuid not null references teams on delete cascade, unique (season_id, team_id));

-- logo_type distinguishes the six asset kinds required by the brief
create table team_logos (
  id uuid primary key default gen_random_uuid(),
  logo_type text not null default 'club_logo' check (logo_type in ('club_logo','competition_logo','team_banner','sponsor_logo','association_logo','player_photo_placeholder')),
  team_id uuid references teams on delete cascade, competition_id uuid references competitions on delete cascade, governing_body_id uuid references governing_bodies on delete cascade,
  sponsor_name text, storage_path text, image_url text, original_source_url text, obtained_on date,
  license_status text not null default 'unknown' check (license_status in ('unknown','permission_granted','licensed','public_domain','not_permitted')),
  is_current boolean default false, created_at timestamptz default now());

-- People
create table players (
  id uuid primary key default gen_random_uuid(), slug text unique not null, full_name text not null, known_as text,
  team_id uuid references teams on delete set null, sport_id uuid not null references sports, position text, nationality text,
  birth_year int, height_cm int, shirt_number int, bio text, is_minor boolean not null default false, is_featured boolean default false,
  is_active boolean default true, created_at timestamptz default now());
create table player_private (player_id uuid primary key references players on delete cascade, date_of_birth date, phone text, email text, address text, notes text);
create table player_photos (id uuid primary key default gen_random_uuid(), player_id uuid not null references players on delete cascade, storage_path text not null, is_primary boolean default false,
  consent_status text not null default 'pending' check (consent_status in ('pending','granted','withheld')), created_at timestamptz default now());
create table player_videos (id uuid primary key default gen_random_uuid(), player_id uuid not null references players on delete cascade, title text, storage_path text not null,
  consent_status text not null default 'pending' check (consent_status in ('pending','granted','withheld')), created_at timestamptz default now());
create table player_achievements (id uuid primary key default gen_random_uuid(), player_id uuid not null references players on delete cascade, title text not null, year int, description text);
create table guardian_consents (id uuid primary key default gen_random_uuid(), player_id uuid not null references players on delete cascade, guardian_name text not null, relationship text, guardian_contact text,
  consent_data boolean default false, consent_photo boolean default false, consent_video boolean default false, consented_on date, expires_on date, document_path text,
  recorded_by uuid references auth.users, created_at timestamptz default now());
create table squads (id uuid primary key default gen_random_uuid(), team_id uuid not null references teams on delete cascade, season_id uuid references competition_seasons on delete cascade,
  player_id uuid not null references players on delete cascade, shirt_number int, position text, is_captain boolean default false, joined_on date, left_on date, unique (season_id, team_id, player_id));
create table coaches (id uuid primary key default gen_random_uuid(), team_id uuid references teams on delete cascade, full_name text not null, role text not null default 'Head coach', nationality text, bio text, is_active boolean default true);

-- Matches
create table matches (
  id uuid primary key default gen_random_uuid(), season_id uuid references competition_seasons on delete cascade, competition_id uuid references competitions,
  round text, home_team_id uuid not null references teams, away_team_id uuid not null references teams, venue text, kickoff_at timestamptz,
  status text not null default 'scheduled' check (status in ('scheduled','live','halftime','finished','postponed','cancelled')),
  minute int, home_score int, away_score int, created_at timestamptz default now(),
  check (home_team_id <> away_team_id), check (status <> 'finished' or (home_score is not null and away_score is not null)));
create unique index matches_uq on matches (season_id, home_team_id, away_team_id, kickoff_at);
create table match_events (id uuid primary key default gen_random_uuid(), match_id uuid not null references matches on delete cascade, team_id uuid references teams, player_id uuid references players, assist_player_id uuid references players,
  event_type text not null check (event_type in ('goal','own_goal','penalty_goal','penalty_missed','yellow_card','red_card','substitution','basket','timeout','other')), minute int, detail text);
create table player_match_statistics (id uuid primary key default gen_random_uuid(), match_id uuid not null references matches on delete cascade, player_id uuid not null references players on delete cascade, team_id uuid references teams,
  position text, minutes int not null default 0, started boolean default false, stats jsonb not null default '{}', unique (match_id, player_id));
create table team_match_statistics (id uuid primary key default gen_random_uuid(), match_id uuid not null references matches on delete cascade, team_id uuid not null references teams, possession numeric, shots int, shots_on_target int,
  clean_sheet boolean default false, stats jsonb not null default '{}', unique (match_id, team_id));
create table league_standings (id uuid primary key default gen_random_uuid(), season_id uuid not null references competition_seasons on delete cascade, team_id uuid not null references teams on delete cascade,
  played int default 0, won int default 0, drawn int default 0, lost int default 0, gf int default 0, ga int default 0, gd int generated always as (gf - ga) stored, points int default 0, unique (season_id, team_id));

-- Ratings (calculated numbers and AI prose are stored separately)
create table player_ratings (
  id uuid primary key default gen_random_uuid(), player_id uuid not null references players on delete cascade, season_id uuid references competition_seasons on delete cascade,
  match_id uuid references matches on delete cascade, scope text not null check (scope in ('season','match')), rating numeric(3,1), eligible boolean not null default false, ineligible_reason text,
  model_version text, minutes int, breakdown jsonb default '[]', data_used jsonb default '{}', calculated_at timestamptz default now(),
  analysis_text text, analysis_model text, analysis_generated_at timestamptz);
create unique index player_ratings_uq on player_ratings (player_id, scope, coalesce(season_id,'00000000-0000-0000-0000-000000000000'), coalesce(match_id,'00000000-0000-0000-0000-000000000000'));
create table player_rating_history (id uuid primary key default gen_random_uuid(), player_id uuid not null references players on delete cascade, season_id uuid references competition_seasons on delete cascade, rating numeric(3,1) not null, model_version text, calculated_at timestamptz default now());

-- Content
create table transfers (id uuid primary key default gen_random_uuid(), player_id uuid not null references players on delete cascade, from_team_id uuid references teams, to_team_id uuid references teams,
  transfer_date date, transfer_type text default 'permanent' check (transfer_type in ('permanent','loan','free','return','retirement')), fee_mwk numeric, notes text);
create table news (id uuid primary key default gen_random_uuid(), slug text unique not null, title text not null, summary text, body text, sport_id uuid references sports, team_id uuid references teams, competition_id uuid references competitions,
  image_url text, status text not null default 'draft' check (status in ('draft','published')), published_at timestamptz, author_id uuid references auth.users, created_at timestamptz default now());
create table broadcasts (
  id uuid primary key default gen_random_uuid(), title text not null, kind text not null default 'match' check (kind in ('match','replay','highlight')),
  home_team text, away_team text, sport_id uuid references sports, competition_id uuid references competitions, match_id uuid references matches on delete set null,
  kickoff_at timestamptz, venue text, thumbnail_url text, provider text not null default 'FIFA+', official_url text not null, embed_url text,
  display_mode text not null default 'external' check (display_mode in ('embed','external')),
  status text not null default 'upcoming' check (status in ('upcoming','live','ended','replay_available','cancelled')),
  link_http_status int, link_checked_at timestamptz, link_manually_verified boolean default false, embeddable_hint boolean,
  is_published boolean not null default false, created_at timestamptz default now(),
  check (official_url ~* '^https://'), check (embed_url is null or embed_url ~* '^https://'),
  check (display_mode <> 'embed' or embed_url is not null),
  check (not is_published or link_manually_verified or link_http_status between 200 and 399));

-- Scouting
create table scout_profiles (id uuid primary key default gen_random_uuid(), user_id uuid unique not null references auth.users on delete cascade, display_name text not null, organisation text, bio text, is_verified boolean default false, created_at timestamptz default now());
create table scout_observations (id uuid primary key default gen_random_uuid(), scout_id uuid not null references scout_profiles on delete cascade, player_id uuid not null references players on delete cascade,
  notes text not null, strengths text, potential int check (potential between 1 and 10), is_approved boolean default false, is_featured boolean default false, created_at timestamptz default now());

-- Users, roles, system
create table users (id uuid primary key references auth.users on delete cascade, email text, display_name text, is_active boolean default true, created_at timestamptz default now());
create table roles (id uuid primary key default gen_random_uuid(), name text unique not null, description text);
create table permissions (id uuid primary key default gen_random_uuid(), key text unique not null, description text);
create table role_permissions (role_id uuid references roles on delete cascade, permission_id uuid references permissions on delete cascade, primary key (role_id, permission_id));
create table user_roles (user_id uuid references auth.users on delete cascade, role_id uuid references roles on delete cascade, primary key (user_id, role_id));
create table notifications (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete cascade, title text not null, body text, link text, is_read boolean default false, created_by uuid references auth.users, created_at timestamptz default now());
create table audit_logs (id bigserial primary key, actor_id uuid, action text, table_name text, record_id text, old_data jsonb, new_data jsonb, created_at timestamptz default now());
create table settings (key text primary key, value jsonb not null);
create table api_rate_limits (id bigserial primary key, user_id uuid, bucket text, created_at timestamptz default now());

-- Provenance columns on every imported/verifiable table
do $$ declare t text; begin
  foreach t in array array['governing_bodies','data_sources','competitions','competition_seasons','teams','team_logos','players','player_photos','player_videos','player_achievements','squads','coaches',
    'matches','match_events','player_match_statistics','team_match_statistics','league_standings','player_ratings','transfers','news','broadcasts'] loop
    execute format('alter table %I add column source_name text, add column source_url text, add column imported_at timestamptz, add column last_verified_at timestamptz,
      add column verification_status verification_status not null default ''unverified'', add column edited_by uuid references auth.users, add column updated_at timestamptz not null default now()', t);
  end loop; end $$;

create index on matches (season_id, kickoff_at); create index on matches (status);
create index on player_match_statistics (player_id); create index on squads (team_id);
create index on league_standings (season_id); create index on player_ratings (scope, rating desc);
create index on audit_logs (created_at desc);
