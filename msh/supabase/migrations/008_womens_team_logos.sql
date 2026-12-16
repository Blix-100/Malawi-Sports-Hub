-- Attach owner-supplied crests to the matching women's football teams.
create temp table womens_logo_map (slug text, file text);
insert into womens_logo_map values
  ('ascent-soccer-academy-football-women', 'ascent-soccer-academy'),
  ('mdf-lioness-football-women', 'mdf-lioness'),
  ('rumphi-sisters-football-women', 'rumphi-sisters'),
  ('chitoliro-heroines-football-women', 'chitoliro-heroines'),
  ('kukoma-ntopwa-women-football-women', 'kukoma-ntopwa-women');

update teams t
set logo_url = '/logos/' || m.file || '.png'
from womens_logo_map m
where t.slug = m.slug;

update team_logos l
set is_current = false
from teams t
join womens_logo_map m on m.slug = t.slug
where l.team_id = t.id and l.is_current;

insert into team_logos (
  logo_type, team_id, image_url, original_source_url, obtained_on,
  license_status, is_current, source_name, verification_status
)
select
  'club_logo', t.id, '/logos/' || m.file || '.png',
  'Supplied by the site owner (confirm permission with the club)',
  current_date, 'unknown', true, 'Site owner upload', 'admin_entered'
from womens_logo_map m
join teams t on t.slug = m.slug
where not exists (
  select 1 from team_logos l
  where l.team_id = t.id and l.image_url = '/logos/' || m.file || '.png'
);

update team_logos l
set is_current = true
from teams t
join womens_logo_map m on m.slug = t.slug
where l.team_id = t.id and l.image_url = '/logos/' || m.file || '.png';
