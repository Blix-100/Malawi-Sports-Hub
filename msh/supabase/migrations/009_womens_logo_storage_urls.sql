-- Point the supplied women's team crests to the public Supabase Storage bucket.
update public.teams t
set logo_url = 'https://eyrmurrcvayvbzqvdkes.supabase.co/storage/v1/object/public/logos/' || m.file
from (values
  ('ascent-soccer-academy-football-women', 'ascent-soccer-academy.png'),
  ('mdf-lioness-football-women', 'mdf-lioness.png'),
  ('rumphi-sisters-football-women', 'rumphi-sisters.png'),
  ('chitoliro-heroines-football-women', 'chitoliro-heroines.png'),
  ('kukoma-ntopwa-women-football-women', 'kukoma-ntopwa-women.png')
) as m(slug, file)
where t.slug = m.slug;

update public.team_logos l
set image_url = 'https://eyrmurrcvayvbzqvdkes.supabase.co/storage/v1/object/public/logos/' || m.file,
    storage_path = m.file
from public.teams t
join (values
  ('ascent-soccer-academy-football-women', 'ascent-soccer-academy.png'),
  ('mdf-lioness-football-women', 'mdf-lioness.png'),
  ('rumphi-sisters-football-women', 'rumphi-sisters.png'),
  ('chitoliro-heroines-football-women', 'chitoliro-heroines.png'),
  ('kukoma-ntopwa-women-football-women', 'kukoma-ntopwa-women.png')
) as m(slug, file) on m.slug = t.slug
where l.team_id = t.id
  and l.logo_type = 'club_logo'
  and l.is_current;
