-- Attaches the club crests in public/logos/ to the matching men's and women's teams.
-- Women's teams use their parent club's crest. Run once, then refresh the site.
create temp table logo_map (slug text, file text);
insert into logo_map values
 ('silver-strikers-football-men','silver-strikers'),('silver-strikers-ladies-football-women','silver-strikers'),
 ('chitipa-united-football-men','chitipa-united'),('creck-sporting-football-men','creck-sporting'),
 ('red-lions-football-men','red-lions'),('moyale-barracks-football-men','moyale-barracks'),
 ('masters-fc-football-men','masters-fc'),('karonga-united-football-men','karonga-united'),
 ('luanar-mitundu-football-men','luanar-mitundu'),('mafco-fc-football-men','mafco-fc'),
 ('civil-service-united-football-men','civil-service-united'),('civil-service-women-football-women','civil-service-united'),
 ('goshen-city-dedza-dynamos-football-men','goshen-city-dedza-dynamos'),('kamuzu-barracks-football-men','kamuzu-barracks'),
 ('mighty-wanderers-football-men','mighty-wanderers'),('mighty-wanderers-queens-football-women','mighty-wanderers'),
 ('ekhaya-fc-football-men','ekhaya-fc'),('blue-eagles-football-men','blue-eagles'),
 ('fcb-nyasa-big-bullets-football-men','fcb-nyasa-big-bullets'),('fcb-nyasa-big-bullets-women-football-women','fcb-nyasa-big-bullets');

update teams t set logo_url = '/logos/' || m.file || '.png' from logo_map m where t.slug = m.slug;

-- keep a record of each asset in the logo register (source = supplied by the site owner; licence still to be confirmed)
delete from team_logos where image_url like '/logos/%';
insert into team_logos (logo_type, team_id, image_url, original_source_url, obtained_on, license_status, is_current, source_name, verification_status)
select 'club_logo', t.id, '/logos/' || m.file || '.png', 'Supplied by the site owner (confirm permission with the club)', current_date, 'unknown', true, 'Site owner upload', 'admin_entered'
from logo_map m join teams t on t.slug = m.slug;
