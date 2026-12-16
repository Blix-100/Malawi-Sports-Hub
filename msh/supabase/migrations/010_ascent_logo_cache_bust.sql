-- Use a new image URL so browsers and the CDN do not keep the old Ascent crest.
update public.teams
set logo_url = 'https://eyrmurrcvayvbzqvdkes.supabase.co/storage/v1/object/public/logos/ascent-soccer-academy.png?v=2'
where slug = 'ascent-soccer-academy-football-women';

update public.team_logos l
set image_url = 'https://eyrmurrcvayvbzqvdkes.supabase.co/storage/v1/object/public/logos/ascent-soccer-academy.png?v=2'
from public.teams t
where l.team_id = t.id
  and t.slug = 'ascent-soccer-academy-football-women'
  and l.logo_type = 'club_logo'
  and l.is_current;
