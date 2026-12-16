# Malawi Sports Hub

**Your Home of Malawian Sports.** A serverless national sports platform for football, netball, basketball and beach soccer in Malawi.

Stack: React 18 + Vite, Chart.js, Supabase (PostgreSQL, Auth, Storage, Realtime, Edge Functions), Vercel. No Apache, XAMPP or PHP. Malawi time (Africa/Blantyre, CAT, UTC+2) and MWK are used throughout.

> **Status, please read.** This is a complete first build (database, security, edge functions, public site, admin) written without access to a package registry or a live Supabase project, so **it has not been compiled or run yet**. Expect to fix a few small errors on first `npm run build` or first migration. Follow "First run" below and report any error text you get.

## Look and feel (v2)

* Live-scores style: dark by default, light on request (sun/moon button in the header, remembered per browser). Date strip, Live/Finished/Upcoming tabs, matches grouped by competition, mobile bottom tab bar.
* **Live table:** standings include matches in play right now, with position arrows, a LIVE tag and last-5 form, and update in real time.
* **Relegation markers:** the bottom four NBS Bank National Division League places and bottom three places in other leagues have a red edge marker.
* **AI rating badges:** colour-coded circles (blue 8+, green 7+, yellow 6+, orange 5+, red below) on the homepage, match page, player pages and leaderboards. Player pages show a bar breakdown of exactly what produced the number.
* **Goal alerts:** a bell menu lets visitors turn alerts, sound and browser notifications on or off and send a test alert. When a live score goes up, a toast (with scorer if the goal event is entered), chime and vibration fire. Alerts rely on Supabase Realtime, which migration 002 enables for `matches` and `match_events`.
* Public pages never show verification statuses, role names or admin wording; those labels, and the Verify button, are visible only to signed-in editors. Public pages still never show `demo` rows (enforced by RLS).

## Match console (live match updates)

Run migration `004_match_console.sql` after 003. Then **Admin → Match console** lets editors (and assigned reporters) run many matches at once:

* **Phases:** Kick off → Half time → Start second half → Full time. The minute counts up automatically for every visitor (45+ / 90+ stoppage shown), and "Set clock" corrects it.
* **Goal:** pick the team, then scorer, optional assist, type (goal, penalty, own goal credited to the opponent; basketball baskets with 1-3 points) and minute. The event and the score change are saved in one database transaction, so they can never disagree, and the goal alert names scorer and assist.
* **Cards and penalties missed**, **substitutions** (player on, player off) and **Undo last event** (reverses the score if it was a goal).
* **Match reporters:** give a user the `reporter` role (Users & roles) and assign matches under **Reporter assignments**. Reporters see only the console and only their assigned, unfinished matches; the database enforces this, not just the screen. Only editors can change a finished match.
* Basketball and netball use the same buttons, but the automatic 45-minute half clock is football-oriented: use "Set clock" or the status buttons for quarters.
* Minutes played per player are still entered under Player statistics after the game.

## Starting mid-season

If a season is already under way, run `006_starting_table.sql` and `012_derive_starting_table_played.sql`, then enter each team's current row under **Admin → Starting table (mid-season)** or import them with **Data imports → starting_table**. Played is calculated from wins, draws, and losses; blank optional totals are saved as zero. The public table is these starting rows plus every finished match you enter afterwards, so only enter matches played *after* the starting table to avoid double counting. A points deduction goes in "Points adjustment". Alternatively import past results with the fixtures importer (home_score and away_score columns), which also builds the results history.

## Club logos

`public/logos/` holds background-free club crests and competition logos. Run `supabase/migrations/007_club_logos.sql` to attach the men's club crests and shared women's club crests, then run `supabase/migrations/008_womens_team_logos.sql` to attach the supplied women's club crests. Upload those PNGs to the public Supabase Storage `logos` bucket, then run `supabase/migrations/009_womens_logo_storage_urls.sql` so the live site can load them independently of its deployment. Run `supabase/migrations/010_ascent_logo_cache_bust.sql` after replacing the Ascent crest so browsers use the updated image. For the newer club and league marks, upload the mapped files and run `supabase/migrations/011_new_team_and_competition_logos.sql`. Competition marks appear on competition cards and detail pages. The records are marked "licence unknown": confirm permission with each club or competition. Replace any logo later under Admin, Team logos and assets.

## What is preloaded (and what is deliberately empty)

* Sports, roles, permissions, the 5 governing bodies and 14 data sources from your brief.
* Competitions: FDH Bank Premiership (16 clubs), NBS Bank National Division League (12), NBM Women's Premiership (10), the 8 regional leagues (tiers 3 and 4), District Championship, FDH Premier Netball League, ONE NICO Top 12 Cup, the five basketball competitions. Season 2026/27 is created only for the three competitions with source pages in the brief.
* Netball and basketball team names are saved as **team records only**, not linked to competitions, because participation is not verified. Link them in *Admin → Season entries* after verifying.
* Songwe Board United keeps "Songwe Border United" as an alias.
* **No** fixtures, results, statistics, players, logos, staff or club histories exist. Beach Soccer has no competitions. Nothing fictional is shown as real.
* Seeded rows are marked `admin_entered` (supplied by you, with source URL), never `official`, until you press **Verify**.

## First run

1. Create a Supabase project. In the SQL editor (or `supabase db push`) run, in order: `001_schema.sql`, `002_security_logic.sql`, `003_seed.sql`, `004_match_console.sql`, `005_grants.sql` (all in `supabase/migrations/`). If the site shows "permission denied for table", 005 has not been run.
2. Copy `.env.example` to `.env` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Settings → API). Never put the service-role key in `.env`.
3. `npm install && npm run dev`, then sign up in the app.
4. Make yourself admin (SQL editor):
   ```sql
   insert into user_roles (user_id, role_id)
   select u.id, r.id from auth.users u, roles r where u.email = 'YOU@EXAMPLE.COM' and r.name in ('admin','editor') on conflict do nothing;
   ```
5. Deploy edge functions (Supabase CLI): `supabase link --project-ref <ref>`, then
   `supabase functions deploy calculate-ratings ai-analysis check-link`
   and set secrets: `supabase secrets set ANTHROPIC_API_KEY=sk-... AI_MODEL=claude-sonnet-5-5 ALLOWED_ORIGIN=https://your-site.vercel.app`
   (check the model name against Anthropic's current docs). Ratings work without the AI key; only written analysis needs it.
6. Auth settings: add your Vercel URL under Authentication → URL Configuration.
7. **Vercel:** import the repo, framework "Vite", add the two `VITE_` variables, deploy. `vercel.json` handles SPA routing and basic security headers.
8. Backups: enable Supabase daily backups (PITR on paid plans) and/or run `scripts/backup.sh`.

## How your requirements map to the code

| Requirement | Where |
|---|---|
| Sources registry (name, category, URL, official, last verified, notes) with link checker | `data_sources`, Admin → Data sources → **Check link**, edge function `check-link` |
| Provenance on every record (source, import date, last verified, status, editor, modified) | columns added to all content tables in `001`; `touch_row` trigger sets editor and time |
| Official / admin / unverified / demo distinction | enum `verification_status`; badges in UI; `demo` rows hidden from the public by RLS |
| Logo management (6 asset types, source URL, date, licence, replace) | Admin → Team logos & assets; `team_logos`; bucket `logos`; shield placeholder when none |
| Player photos (upload, crop, replace, remove, primary, consent) and videos | Admin → Player photographs & videos; private buckets with signed URLs; consent trigger |
| Guardian consent for minors | `guardian_consents`, `player_private.date_of_birth` sets `is_minor`; minors hidden publicly unless data consent exists; DB refuses to publish minors' media without consent |
| Competition, season, team, squad, coach management | generic admin screens driven by `src/admin/resources.js` |
| Fixtures, results, live scores, events, Match Centre | Admin → Fixtures, Live scores; Realtime updates on `/match/:id` and the homepage |
| League tables (men's and women's never merged) | `recompute_standings` trigger per season; points per season configurable |
| Player statistics for 4 sports, leaderboards | `player_match_statistics.stats` (JSON, field lists in `src/lib/sports.js`), views `v_player_stat_totals` etc. Only verified stats from finished matches count; GK clean sheets vs team clean sheets are separate |
| AI ratings out of 10, explained, separate from AI prose | `src/lib/ratings.js` (deterministic, position-specific), edge functions `calculate-ratings` and `ai-analysis`; breakdown shown on player pages; no photos used; minimum minutes enforced |
| Best Player of the Week, Most Improved | match-scope ratings in last 7 days; `player_rating_history` deltas |
| Watch Live (FIFA+ and other providers), embed vs external | `broadcasts`; DB refuses to publish unless link checked or manually confirmed; embed only when you supply an authorised embed URL |
| SCOUTS | scout profiles (admin-verified), observations (admin-approved and featured) |
| Roles, RLS, audit logs, rate limits, backups | `002_security_logic.sql`, `api_rate_limits` used by edge functions, `scripts/backup.sh` |
| CSV import/export with duplicate protection | Admin → Data imports (competitions, teams, players, fixtures), Export CSV on every list |

## Things that need your hands (by design)

* **Logos:** the app does not scrape SULOM or anyone else. Download logos from the official pages yourself, upload them, and record the source URL and permission status.
* **FIFA+ links:** open FIFA+, copy the real match URL, add it under Broadcasts, press **Check link**, then publish. Many providers block bots (HTTP 403 or 401): if so, open the link yourself and tick the "I opened the link and confirmed it" box.
* **Embeds:** use only when the provider allows framing; the link checker reports X-Frame-Options / frame-ancestors as a hint, not as permission.
* **Facts:** club histories, founding years, stadiums, staff, social links and squads are all left blank and flagged "needs completing".

## Known limitations

* Basketball and beach soccer positions and the rating weights are sensible starting points, not league-validated. Tune `src/lib/ratings.js` (and the copy in `supabase/functions/_shared/ratings.js`; keep them identical).
* Video upload is capped at 50 MB (Supabase default).
* Notifications are in-app only (no email or push yet).
* Rate limiting covers the edge functions; add Supabase Auth rate limits and an upstream WAF for the whole site if traffic grows.
* Tests are not included.

## Project layout

```
supabase/migrations/   001 schema, 002 security + logic, 003 seed
supabase/functions/    calculate-ratings, ai-analysis, check-link, _shared
src/pages/             public site        src/admin/  admin dashboard
src/lib/               supabase, auth, ratings, sports/stat definitions, time (CAT), csv
sample-data/           CSV templates (headers only: no fictional data)
```
