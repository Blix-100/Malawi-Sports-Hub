import { useState } from 'react';
import { supabase, q } from '../lib/supabase';
import { useQuery } from '../lib/hooks';
import { Q, Empty } from '../components/ui';
import { LeaderTable, RatingsTable, fetchLeaders, fetchPassAccuracy, fetchAppearances } from '../components/data';
import { SPORTS, LEADER_KEYS } from '../lib/sports';
import { Link } from 'react-router-dom';

export default function Leaderboards() {
  const [sport, setSport] = useState('football'); const [sid, setSid] = useState('');
  const seasons = useQuery(() => q(supabase.from('competition_seasons').select('id,label,is_current,competitions!inner(name,sports!inner(slug))').eq('competitions.sports.slug', sport)), [sport]);
  const ids = sid ? [sid] : (seasons.data || []).filter(s => s.is_current).map(s => s.id).concat(sid ? [] : []);
  const useIds = sid ? [sid] : (ids.length ? ids : (seasons.data || []).map(s => s.id));
  const week = useQuery(async () => { const since = new Date(Date.now() - 7 * 864e5).toISOString();
    return q(supabase.from('player_ratings').select('rating,players(full_name,slug,teams(name)),matches!inner(kickoff_at)').eq('scope', 'match').eq('eligible', true).gte('matches.kickoff_at', since).order('rating', { ascending: false }).limit(5)); }, []);
  const improved = useQuery(async () => { const rows = await q(supabase.from('player_rating_history').select('player_id,rating,calculated_at,players(full_name,slug,teams(name))').order('calculated_at', { ascending: false }).limit(500));
    const by = {}; rows.forEach(r => (by[r.player_id] ||= []).push(r));
    return Object.values(by).filter(a => a.length > 1).map(a => ({ ...a[0].players, id: a[0].player_id, total: +(a[0].rating - a[1].rating).toFixed(1) })).filter(x => x.total > 0).sort((a, b) => b.total - a.total).slice(0, 5); }, []);
  return <><h1>Leaderboards</h1>
    <div className="card mu">Only verified statistics from finished matches are counted. Rate-based boards (accuracy, AI rating) also require a minimum number of minutes. Goalkeeper clean sheets are listed separately from team clean sheets.</div>
    <div className="row" style={{ marginBottom: 12 }}><select style={{ width: 'auto' }} value={sport} onChange={e => { setSport(e.target.value); setSid(''); }}>{SPORTS.map(s => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select>
      <select style={{ width: 'auto' }} value={sid} onChange={e => setSid(e.target.value)}><option value="">Current seasons</option>{(seasons.data || []).map(s => <option key={s.id} value={s.id}>{s.competitions.name} {s.label}</option>)}</select></div>
    {!useIds.length ? <Empty>No seasons exist for this sport yet.</Empty> : <div className="grid">
      {LEADER_KEYS[sport].map(([k, t]) => <LeaderTable key={k + useIds.join()} title={t} loader={() => fetchLeaders(k, useIds, 10)} deps={[useIds.join(), k]} />)}
      {sport === 'football' && <LeaderTable title="Highest Passing Accuracy" note="Needs 100+ attempted passes and 180+ minutes." loader={() => fetchPassAccuracy(useIds)} deps={[useIds.join()]} />}
      <LeaderTable title="Most Appearances" loader={() => fetchAppearances(useIds)} deps={[useIds.join()]} />
      <RatingsTable seasonIds={useIds} /></div>}
    <div className="grid"><div className="card"><h3>Best Player of the Week</h3><Q s={week} empty="No rated performances in the last 7 days.">{d => <table><tbody>{d.map((r, i) => <tr key={i}><td><Link to={`/player/${r.players.slug}`}>{r.players.full_name}</Link><div className="mu">{r.players.teams?.name}</div></td><td className="n"><b>{r.rating}</b></td></tr>)}</tbody></table>}</Q></div>
      <div className="card"><h3>Most Improved Player</h3><Q s={improved} empty="Needs at least two rating calculations per player.">{d => <table><tbody>{d.map(r => <tr key={r.id}><td><Link to={`/player/${r.slug}`}>{r.full_name}</Link><div className="mu">{r.teams?.name}</div></td><td className="n"><b>+{r.total}</b></td></tr>)}</tbody></table>}</Q></div></div></>;
}
