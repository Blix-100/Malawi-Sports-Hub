// Generates written analysis. The model only sees the stored statistics and calculated rating; it cannot change them.
import { handler, json, requireEditor, rateLimit, HttpError } from '../_shared/auth.ts';

Deno.serve(handler(async (req) => {
  const { admin, user } = await requireEditor(req);
  await rateLimit(admin, user.id, 'ai-analysis', 20, 60);
  const { player_id, season_id } = await req.json();
  if (!/^[0-9a-f-]{36}$/.test(player_id ?? '') || !/^[0-9a-f-]{36}$/.test(season_id ?? '')) throw new HttpError(400, 'player_id and season_id required');
  const key = Deno.env.get('ANTHROPIC_API_KEY'); if (!key) throw new HttpError(500, 'ANTHROPIC_API_KEY secret is not set');
  const { data: r } = await admin.from('player_ratings').select('*, players(full_name, position, sports(name))').eq('player_id', player_id).eq('season_id', season_id).eq('scope', 'season').maybeSingle();
  if (!r) throw new HttpError(404, 'No calculated rating. Run the rating engine first.');
  if (!r.eligible) throw new HttpError(422, r.ineligible_reason || 'Player is not eligible for a rating');
  const model = Deno.env.get('AI_MODEL') ?? 'claude-sonnet-5-5';
  const facts = { player: r.players.full_name, sport: r.players.sports.name, position: r.data_used.position, minutes: r.minutes, statistics: r.data_used.stats, rating_out_of_10: r.rating, breakdown: r.breakdown };
  const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model, max_tokens: 500,
      system: 'You write short, neutral performance analyses for a Malawian sports site. Use ONLY the JSON facts provided. Never invent statistics, matches, injuries, personal details or appearance. Do not alter or reinterpret the numeric rating. If data is thin, say so. 90-140 words, plain prose, no headings.',
      messages: [{ role: 'user', content: 'Facts:\n' + JSON.stringify(facts) }] }) });
  if (!res.ok) throw new HttpError(502, 'AI provider error: ' + res.status);
  const text = (await res.json()).content?.filter((c: any) => c.type === 'text').map((c: any) => c.text).join('\n').trim();
  await admin.from('player_ratings').update({ analysis_text: text, analysis_model: model, analysis_generated_at: new Date().toISOString() }).eq('id', r.id);
  return json({ analysis: text, model });
}));
