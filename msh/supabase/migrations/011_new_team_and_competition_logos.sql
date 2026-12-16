-- Run only after all mapped PNGs have been uploaded to the public "logos" bucket.
create temporary table if not exists new_team_logo_map (slug text, file text);
truncate table new_team_logo_map;
insert into new_team_logo_map values
  ('songwe-board-united-football-men', 'songwe-board-united-football-men.png'),
  ('extreme-fc-football-men', 'extreme-fc-football-men.png'),
  ('mzuzu-city-hammers-football-men', 'mzuzu-city-hammers-football-men.png'),
  ('fomo-fc-football-men', 'fomo-fc-football-men.png'),
  ('chilobwe-united-football-men', 'chilobwe-united-football-men.png'),
  ('embangweni-united-football-men', 'embangweni-united-football-men.png'),
  ('ntaja-united-football-men', 'ntaja-united-football-men.png'),
  ('namitete-zitha-football-men', 'namitete-zitha-football-men.png'),
  ('mighty-tigers-football-men', 'mighty-tigers-football-men.png'),
  ('ndirande-stars-football-men', 'ndirande-stars-football-men.png'),
  ('bangwe-all-stars-football-men', 'bangwe-all-stars-football-men.png'),
  ('changalume-barracks-football-men', 'changalume-barracks-football-men.png'),
  ('fact-ladies-football-women', 'fact-ladies-football-women.png');

create temporary table if not exists new_competition_logo_map (slug text, file text);
truncate table new_competition_logo_map;
insert into new_competition_logo_map values
  ('nbm-womens-premiership', 'nbm-womens-premiership.png'),
  ('fdh-bank-premiership', 'fdh-bank-premiership.png'),
  ('nbs-bank-national-division-league', 'nbs-bank-national-division-league.png');

update teams t
set logo_url = 'https://eyrmurrcvayvbzqvdkes.supabase.co/storage/v1/object/public/logos/' || m.file
from new_team_logo_map m
where t.slug = m.slug;

update team_logos l
set is_current = false
from teams t
join new_team_logo_map m on m.slug = t.slug
where l.team_id = t.id and l.logo_type = 'club_logo' and l.is_current;

update team_logos l
set storage_path = m.file,
    image_url = 'https://eyrmurrcvayvbzqvdkes.supabase.co/storage/v1/object/public/logos/' || m.file,
    original_source_url = 'Supplied by the site owner',
    obtained_on = current_date,
    license_status = 'unknown',
    is_current = true,
    source_name = 'Site owner upload',
    verification_status = 'admin_entered'
from teams t
join new_team_logo_map m on m.slug = t.slug
where l.team_id = t.id and l.logo_type = 'club_logo' and l.storage_path = m.file;

insert into team_logos (
  logo_type, team_id, storage_path, image_url, original_source_url, obtained_on,
  license_status, is_current, source_name, verification_status
)
select
  'club_logo', t.id, m.file,
  'https://eyrmurrcvayvbzqvdkes.supabase.co/storage/v1/object/public/logos/' || m.file,
  'Supplied by the site owner', current_date, 'unknown', true, 'Site owner upload', 'admin_entered'
from new_team_logo_map m
join teams t on t.slug = m.slug
where not exists (
  select 1 from team_logos l
  where l.team_id = t.id and l.logo_type = 'club_logo' and l.storage_path = m.file
);

update competitions c
set logo_url = 'https://eyrmurrcvayvbzqvdkes.supabase.co/storage/v1/object/public/logos/' || m.file
from new_competition_logo_map m
where c.slug = m.slug;

update team_logos l
set is_current = false
from competitions c
join new_competition_logo_map m on m.slug = c.slug
where l.competition_id = c.id and l.logo_type = 'competition_logo' and l.is_current;

update team_logos l
set storage_path = m.file,
    image_url = 'https://eyrmurrcvayvbzqvdkes.supabase.co/storage/v1/object/public/logos/' || m.file,
    original_source_url = 'Supplied by the site owner',
    obtained_on = current_date,
    license_status = 'unknown',
    is_current = true,
    source_name = 'Site owner upload',
    verification_status = 'admin_entered'
from competitions c
join new_competition_logo_map m on m.slug = c.slug
where l.competition_id = c.id and l.logo_type = 'competition_logo' and l.storage_path = m.file;

insert into team_logos (
  logo_type, competition_id, storage_path, image_url, original_source_url, obtained_on,
  license_status, is_current, source_name, verification_status
)
select
  'competition_logo', c.id, m.file,
  'https://eyrmurrcvayvbzqvdkes.supabase.co/storage/v1/object/public/logos/' || m.file,
  'Supplied by the site owner', current_date, 'unknown', true, 'Site owner upload', 'admin_entered'
from new_competition_logo_map m
join competitions c on c.slug = m.slug
where not exists (
  select 1 from team_logos l
  where l.competition_id = c.id and l.logo_type = 'competition_logo' and l.storage_path = m.file
);
