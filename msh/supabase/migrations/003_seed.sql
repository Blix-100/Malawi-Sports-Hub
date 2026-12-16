-- Seed: reference data taken from the project brief. Records are marked 'admin_entered'
-- (supplied by the owner) with their source URL. Nothing is marked 'official' until an admin verifies it.
insert into sports (slug, name) values ('football','Football'),('netball','Netball'),('basketball','Basketball'),('beach-soccer','Beach Soccer') on conflict do nothing;
insert into roles (name, description) values ('admin','Full access'),('editor','Manage content and data'),('scout','Submit scouting observations'),('user','Registered fan') on conflict do nothing;
insert into permissions (key, description) values ('manage_users','Manage users and roles'),('manage_content','Edit sports data'),('manage_broadcasts','Publish broadcasts'),
 ('run_ratings','Run rating engine and AI analysis'),('view_audit','View audit logs'),('submit_observations','Submit scouting observations') on conflict do nothing;
insert into role_permissions select r.id, p.id from roles r join permissions p on
  (r.name = 'admin') or (r.name = 'editor' and p.key in ('manage_content','manage_broadcasts','run_ratings')) or (r.name = 'scout' and p.key = 'submit_observations') on conflict do nothing;
insert into settings (key, value) values ('site_name','"Malawi Sports Hub"'),('timezone','"Africa/Blantyre"'),('currency','"MWK"') on conflict do nothing;

insert into governing_bodies (slug, name, sport_id, website, source_name, source_url, verification_status)
select v.slug, v.name, s.id, v.web, 'Project brief', v.web, 'admin_entered'::verification_status from (values
 ('fam','Football Association of Malawi','football','https://fam.mw/'),
 ('sulom','Super League of Malawi','football','https://sulommw.com/'),
 ('nam','Netball Association of Malawi','netball','https://netballmalawi.com/'),
 ('bam','Basketball Association of Malawi','basketball','https://about.fiba.basketball/en/national-federations/271-malawi'),
 ('nbsa','National Beach Soccer Association (under FAM)','beach-soccer','https://fam.mw/nbfa/')) v(slug,name,sp,web)
join sports s on s.slug = v.sp on conflict do nothing;

insert into data_sources (name, category, url, is_official, notes, source_name, verification_status) values
 ('Football Association of Malawi','Football','https://fam.mw/',true,'Also the parent of the National Beach Soccer Association','Project brief','unverified'),
 ('FAM Club Directory','Football','https://fam.mw/club/',true,null,'Project brief','unverified'),
 ('Super League of Malawi','Football','https://sulommw.com/',true,'First reference for Premiership club pages and logos','Project brief','unverified'),
 ('National Division League 2026/27','Football','https://fam.mw/ndl-2026-27/',true,null,'Project brief','unverified'),
 ('Women''s Premiership 2026/27','Football','https://fam.mw/competition/nwp-2026-27/',true,null,'Project brief','unverified'),
 ('FIFA','Football','https://www.fifa.com/',true,'Also used for broadcasting','Project brief','unverified'),
 ('Netball Association of Malawi','Netball','https://netballmalawi.com/',true,null,'Project brief','unverified'),
 ('Netball Association of Malawi: About','Netball','https://netballmalawi.com/about/',true,null,'Project brief','unverified'),
 ('World Netball','Netball','https://netball.sport/',true,null,'Project brief','unverified'),
 ('FIBA: Malawi federation directory','Basketball','https://about.fiba.basketball/en/national-federations/271-malawi',true,null,'Project brief','unverified'),
 ('FIBA','Basketball','https://www.fiba.basketball/',true,null,'Project brief','unverified'),
 ('FIBA Africa','Basketball','https://www.fiba.basketball/en/regions/africa',true,null,'Project brief','unverified'),
 ('National Beach Soccer Association','Beach Soccer','https://fam.mw/nbfa/',true,null,'Project brief','unverified'),
 ('FIFA+','Broadcasting','https://www.plus.fifa.com/',true,'Streaming catalogue entries are historical; availability must be checked per match','Project brief','unverified')
on conflict (url) do nothing;

-- Competitions
insert into competitions (slug, name, sport_id, gender, tier, region, governing_body_id, official_url, description, source_name, source_url, verification_status)
select v.slug, v.name, s.id, v.gender, v.tier, v.region, g.id, v.url, v.descr, 'Project brief', v.url, 'admin_entered'::verification_status from (values
 ('fdh-bank-premiership','FDH Bank Premiership','football','men',1,null,'sulom','https://sulommw.com/','Tier 1. Governed by the Football Association of Malawi / Super League of Malawi.'),
 ('nbs-bank-national-division-league','NBS Bank National Division League','football','men',2,null,'fam','https://fam.mw/ndl-2026-27/','Tier 2.'),
 ('nbm-womens-premiership','NBM Women''s Premiership','football','women',null,null,'fam','https://fam.mw/competition/nwp-2026-27/','Women''s top division. Separate standings from the men''s game.'),
 ('southern-region-division-league-one','Southern Region Division League One','football','men',3,'Southern','fam','https://fam.mw/',null),
 ('central-region-division-league-one','Central Region Division League One','football','men',3,'Central','fam','https://fam.mw/',null),
 ('northern-region-division-league-one','Northern Region Division League One','football','men',3,'Northern','fam','https://fam.mw/',null),
 ('eastern-region-division-league-one','Eastern Region Division League One','football','men',3,'Eastern','fam','https://fam.mw/',null),
 ('southern-region-division-league-two','Southern Region Division League Two','football','men',4,'Southern','fam','https://fam.mw/',null),
 ('central-region-division-league-two','Central Region Division League Two','football','men',4,'Central','fam','https://fam.mw/',null),
 ('northern-region-division-league-two','Northern Region Division League Two','football','men',4,'Northern','fam','https://fam.mw/',null),
 ('eastern-region-division-league-two','Eastern Region Division League Two','football','men',4,'Eastern','fam','https://fam.mw/',null),
 ('district-championship','District Championship','football','men',5,null,'fam','https://fam.mw/',null),
 ('fdh-premier-netball-league','FDH Premier Netball League','netball','unspecified',null,null,'nam','https://netballmalawi.com/',null),
 ('one-nico-top-12-cup','ONE NICO Top 12 Cup','netball','unspecified',null,null,'nam','https://netballmalawi.com/',null),
 ('cezobal-super-league','CEZOBAL Super League','basketball','unspecified',null,null,'bam','https://about.fiba.basketball/en/national-federations/271-malawi',null),
 ('basmal-national-championship','BASMAL National Championship','basketball','unspecified',null,null,'bam','https://about.fiba.basketball/en/national-federations/271-malawi',null),
 ('central-zone-basketball-league','Central Zone Basketball League','basketball','unspecified',null,'Central','bam','https://about.fiba.basketball/en/national-federations/271-malawi',null),
 ('northern-zone-basketball-league','Northern Zone Basketball League','basketball','unspecified',null,'Northern','bam','https://about.fiba.basketball/en/national-federations/271-malawi',null),
 ('southern-zone-basketball-league','Southern Zone Basketball League','basketball','unspecified',null,'Southern','bam','https://about.fiba.basketball/en/national-federations/271-malawi',null)
) v(slug,name,sp,gender,tier,region,gb,url,descr) join sports s on s.slug = v.sp left join governing_bodies g on g.slug = v.gb on conflict do nothing;
-- Beach soccer: intentionally no competitions seeded (none can be verified yet). Add them in Admin.

-- 2026/27 seasons for the three competitions whose source pages are listed in the brief
insert into competition_seasons (competition_id, label, is_current)
select id, '2026/27', true from competitions where slug in ('fdh-bank-premiership','nbs-bank-national-division-league','nbm-womens-premiership')
on conflict do nothing;
update competition_seasons set source_name='Project brief', verification_status='admin_entered';

-- Teams (club records)
create temp table seed_teams (name text, sport text, gender text, comp text, national boolean default false);
insert into seed_teams (name, sport, gender, comp) values
 ('Blue Eagles','football','men','fdh-bank-premiership'),('Chitipa United','football','men','fdh-bank-premiership'),('Civil Service United','football','men','fdh-bank-premiership'),
 ('Creck Sporting','football','men','fdh-bank-premiership'),('Ekhaya FC','football','men','fdh-bank-premiership'),('FCB Nyasa Big Bullets','football','men','fdh-bank-premiership'),
 ('Kamuzu Barracks','football','men','fdh-bank-premiership'),('Karonga United','football','men','fdh-bank-premiership'),('MAFCO FC','football','men','fdh-bank-premiership'),
 ('Mighty Wanderers','football','men','fdh-bank-premiership'),('Moyale Barracks','football','men','fdh-bank-premiership'),('Goshen City Dedza Dynamos','football','men','fdh-bank-premiership'),
 ('Masters FC','football','men','fdh-bank-premiership'),('Luanar Mitundu','football','men','fdh-bank-premiership'),('Red Lions','football','men','fdh-bank-premiership'),('Silver Strikers','football','men','fdh-bank-premiership'),
 ('Songwe Board United','football','men','nbs-bank-national-division-league'),('Extreme FC','football','men','nbs-bank-national-division-league'),('Mzuzu City Hammers','football','men','nbs-bank-national-division-league'),
 ('FOMO FC','football','men','nbs-bank-national-division-league'),('Chilobwe United','football','men','nbs-bank-national-division-league'),('Embangweni United','football','men','nbs-bank-national-division-league'),
 ('Ntaja United','football','men','nbs-bank-national-division-league'),('Namitete Zitha','football','men','nbs-bank-national-division-league'),('Mighty Tigers','football','men','nbs-bank-national-division-league'),
 ('Ndirande Stars','football','men','nbs-bank-national-division-league'),('Bangwe All Stars','football','men','nbs-bank-national-division-league'),('Changalume Barracks','football','men','nbs-bank-national-division-league'),
 ('Silver Strikers Ladies','football','women','nbm-womens-premiership'),('Ascent Soccer Academy','football','women','nbm-womens-premiership'),('Civil Service Women','football','women','nbm-womens-premiership'),
 ('MDF Lioness','football','women','nbm-womens-premiership'),('FCB Nyasa Big Bullets Women','football','women','nbm-womens-premiership'),('Kukoma Ntopwa Women','football','women','nbm-womens-premiership'),
 ('Mighty Wanderers Queens','football','women','nbm-womens-premiership'),('FACT Ladies','football','women','nbm-womens-premiership'),('Rumphi Sisters','football','women','nbm-womens-premiership'),('Chitoliro Heroines','football','women','nbm-womens-premiership'),
 -- Netball and basketball: starter references only. Participation in specific competitions is NOT asserted.
 ('Blue Eagles','netball','unspecified',null),('Civonets','netball','unspecified',null),('Kukoma Diamonds','netball','unspecified',null),
 ('Bravehearts','basketball','unspecified',null),('FDH Bricks','basketball','unspecified',null),('Mimbulu','basketball','unspecified',null),
 ('CDH Investment Bank','basketball','unspecified',null),('Central Knights','basketball','unspecified',null),('Magang’a','basketball','unspecified',null);
insert into seed_teams (name, sport, gender, comp, national) values ('Malawi Queens','netball','unspecified',null,true),('Malawi Kings','netball','unspecified',null,true);

insert into teams (slug, name, sport_id, gender, is_national_team, source_name, source_url, verification_status)
select slugify(t.name) || '-' || t.sport || case when t.gender = 'unspecified' then '' else '-' || t.gender end, t.name, s.id, t.gender, t.national,
  'Project brief', coalesce(c.official_url, case t.sport when 'netball' then 'https://netballmalawi.com/' when 'basketball' then 'https://about.fiba.basketball/en/national-federations/271-malawi' end), 'admin_entered'::verification_status
from seed_teams t join sports s on s.slug = t.sport left join competitions c on c.slug = t.comp on conflict do nothing;
update teams set aliases = array['Songwe Border United'] where slug = 'songwe-board-united-football-men';

insert into competition_teams (season_id, team_id)
select cs.id, tm.id from seed_teams t
join competitions c on c.slug = t.comp join competition_seasons cs on cs.competition_id = c.id and cs.label = '2026/27'
join sports s on s.slug = t.sport join teams tm on tm.name = t.name and tm.sport_id = s.id and tm.gender = t.gender
on conflict do nothing;
