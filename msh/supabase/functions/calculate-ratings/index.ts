// Calculates season + match ratings from VERIFIED statistics only. Deterministic; no AI involved.
import { handler, json, requireEditor, rateLimit, HttpError } from '../_shared/auth.ts';
import { rate, MODEL_VERSION } from '../_shared/ratings.js';

Deno.serve(handler(async (req) => {
  const { admin, user } = await requireEditor(req);
  await rateLimit(admin, user.id, 'calc-ratings', 30, 60);
  const { season_id } = await req.json();
  if (!/^[0-9a-f-]{36}$/.test(season_id ?? '')) throw new HttpError(400, 'season_id (uuid) required');
  const { data: season } = await admin.from('competition_seasons').select('id, competitions(sports(slug))').eq('id', season_id).single();
  if (!season) throw new HttpError(404, 'Season not found');
  const sport = (season as any).competitions.sports.slug as string;

  const { data: rows, error } = await admin.from('player_match_statistics')
    .select('player_id, match_id, position, minutes, stats, matches!inner(season_id, status)')
    .eq('matches.season_id', season_id).eq('matches.status', 'finished').in('verification_status', ['official', 'admin_entered']);
  if (error) throw new HttpError(500, error.message);

  const matchRows: any[] = [], seasonAgg = new Map<string, any>();
  for (const r of rows ?? []) {
    const m = rate(sport, r.position, r.stats, r.minutes, { match: true });
    matchRows.push({ player_id: r.player_id, season_id, match_id: r.match_id, scope: 'match', rating: m.rating, eligible: m.eligible, ineligible_reason: m.reason,
      model_version: MODEL_VERSION, minutes: r.minutes, breakdown: m.breakdown, data_used: m.data_used, verification_status: 'admin_entered', source_name: 'Rating engine' });
    const a = seasonAgg.get(r.player_id) ?? { stats: {}, minutes: 0, pos: {} };
    a.minutes += r.minutes || 0; a.pos[r.position] = (a.pos[r.position] || 0) + 1;
    for (const [k, v] of Object.entries(r.stats || {})) a.stats[k] = (a.stats[k] || 0) + (Number(v) || 0);
    seasonAgg.set(r.player_id, a);
  }
  const seasonRows: any[] = [], history: any[] = [];
  for (const [player_id, a] of seasonAgg) {
    const position = Object.entries(a.pos).sort((x: any, y: any) => y[1] - x[1])[0]?.[0];
    const s = rate(sport, position, a.stats, a.minutes);
    seasonRows.push({ player_id, season_id, scope: 'season', rating: s.rating, eligible: s.eligible, ineligible_reason: s.reason, model_version: MODEL_VERSION,
      minutes: a.minutes, breakdown: s.breakdown, data_used: s.data_used, verification_status: 'admin_entered', source_name: 'Rating engine' });
    if (s.eligible) history.push({ player_id, season_id, rating: s.rating, model_version: MODEL_VERSION });
  }
  // Replace previous calculations for this season (analysis text is regenerated on demand)
  await admin.from('player_ratings').delete().eq('season_id', season_id);
  for (let i = 0; i < matchRows.length; i += 500) await admin.from('player_ratings').insert(matchRows.slice(i, i + 500));
  if (seasonRows.length) await admin.from('player_ratings').insert(seasonRows);
  if (history.length) await admin.from('player_rating_history').insert(history);
  return json({ players: seasonRows.length, eligible: history.length, match_ratings: matchRows.length, model: MODEL_VERSION });
}));
