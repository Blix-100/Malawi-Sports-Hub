-- Played is the sum of wins, draws, and losses; derive it before the table constraint runs.
create or replace function sync_standings_adjustment_played()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  new.played := new.won + new.drawn + new.lost;
  return new;
end $$;

drop trigger if exists sync_standings_adjustment_played on public.standings_adjustments;
create trigger sync_standings_adjustment_played
before insert or update of played, won, drawn, lost
on public.standings_adjustments
for each row execute function sync_standings_adjustment_played();
