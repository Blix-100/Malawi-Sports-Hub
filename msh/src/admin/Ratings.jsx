import { useState } from 'react';
import { supabase, q } from '../lib/supabase';
import { useQuery } from '../lib/hooks';
import { Q } from '../components/ui';

export function Ratings() {
  const [sid, setSid] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState('');
  const seasons = useQuery(() => q(supabase.from('competition_seasons').select('id,label,competitions(name)')));
  const rows = useQuery(async () => sid ? q(supabase.from('player_ratings').select('id,player_id,rating,eligible,ineligible_reason,minutes,analysis_text,calculated_at,players(full_name)').eq('season_id', sid).eq('scope', 'season').order('rating', { ascending: false, nullsFirst: false })) : [], [sid]);
  const call = async (name, body, label) => { setBusy(label); setMsg(''); const { data, error } = await supabase.functions.invoke(name, { body }); setBusy(''); if (error) { let t = error.message; try { t = (await error.context.json()).error || t; } catch {} return setMsg('Error: ' + t); } setMsg(JSON.stringify(data)); rows.reload(); };
  return <div><h2>AI ratings</h2><p className="mu">Step 1 calculates ratings (out of 10) from verified match statistics using the transparent model. Step 2 optionally writes a short analysis with AI from those same numbers. The AI text never changes the rating and no photos are used.</p>
    <div className="card row"><select style={{ width: 'auto' }} value={sid} onChange={e => setSid(e.target.value)}><option value="">Select season…</option>{(seasons.data || []).map(s => <option key={s.id} value={s.id}>{s.competitions.name} {s.label}</option>)}</select>
      <button disabled={!sid || busy} onClick={() => call('calculate-ratings', { season_id: sid }, 'calc')}>{busy === 'calc' ? 'Calculating…' : 'Calculate ratings'}</button>
      <button className="s" disabled={!sid} onClick={async () => { setMsg(''); const { error } = await supabase.rpc('recompute_standings', { p_season: sid }); setMsg(error ? 'Error: ' + error.message : 'Standings recomputed'); }}>Recompute standings</button></div>
    {msg && <div className={msg.startsWith('Error') ? 'err' : 'mu'}>{msg}</div>}
    {sid && <Q s={rows} empty="No ratings yet. Enter verified statistics, then calculate.">{d => <div className="card tw"><table><thead><tr><th>Player</th><th className="n">Rating</th><th className="n">Min</th><th>Status</th><th>Analysis</th></tr></thead><tbody>{d.map(r => <tr key={r.id}><td>{r.players.full_name}</td><td className="n"><b>{r.rating ?? '–'}</b></td><td className="n">{r.minutes}</td><td className="mu">{r.eligible ? 'eligible' : r.ineligible_reason}</td>
      <td>{r.eligible && <button className="s sm" disabled={!!busy} onClick={() => call('ai-analysis', { player_id: r.player_id, season_id: sid }, r.id)}>{busy === r.id ? '…' : r.analysis_text ? 'Regenerate' : 'Generate'}</button>}</td></tr>)}</tbody></table></div>}</Q>}</div>;
}
export function LeaderboardAdmin() {
  const [msg, setMsg] = useState('');
  return <div><h2>Leaderboards</h2><p className="mu">Leaderboards are computed live from verified player statistics in finished matches, so there is nothing to edit. If a table looks stale, recompute standings below. To exclude a player, mark their statistics as unverified.</p>
    <button onClick={async () => { const s = await q(supabase.from('competition_seasons').select('id')); let n = 0; for (const x of s) { const { error } = await supabase.rpc('recompute_standings', { p_season: x.id }); if (!error) n++; } setMsg(`Recomputed ${n} season(s)`); }}>Recompute all standings</button>
    {msg && <p className="mu">{msg}</p>} <p><a href="/leaderboards">Open public leaderboards</a></p></div>;
}
