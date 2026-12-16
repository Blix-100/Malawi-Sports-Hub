-- Run LAST. Newer Supabase projects do not automatically give the API roles access to tables created with SQL.
-- Row Level Security (set up in 002) still decides which rows each visitor may see or change.

-- Safety fix: this table was missing its security rules
alter table player_rating_history enable row level security;
drop policy if exists "public read" on player_rating_history;
drop policy if exists "editor write" on player_rating_history;
create policy "public read" on player_rating_history for select using (true);
create policy "editor write" on player_rating_history for all using (is_editor()) with check (is_editor());

grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
alter default privileges in schema public grant select on tables to anon;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to anon, authenticated;
