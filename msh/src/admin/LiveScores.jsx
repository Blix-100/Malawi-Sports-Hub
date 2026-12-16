import { useState } from 'react';
import { supabase, q } from '../lib/supabase';
import { useQuery } from '../lib/hooks';
import { Q } from '../components/ui';
import { fmtDT } from '../lib/time';

function Row({ m, done }) {
  const [v, setV] = useState({ home_score: m.home_score ?? 0, away_score: m.away_score ?? 0, minute: m.minute ?? '', status: m.status }); const [msg, setMsg] = useState('');
  const save = async (patch = {}) => { const p = { ...v, ...patch, minute: (patch.minute ?? v.minute) === '' ? null : Number(patch.minute ?? v.minute) }; setV(x => ({ ...x, ...patch })); try { await q(supabase.from('matches').update(p).eq('id', m.id)); setMsg('Saved'); done(); } catch (e) { setMsg('Error: ' + e.message); } };
  return <div className="card"><div className="row sp"><b>{m.home.name} v {m.away.name}</b><span className="mu">{fmtDT(m.kickoff_at)}</span></div>
    <div className="row"><button className="s sm" onClick={() => save({ home_score: v.home_score + 1 })}>+1 {m.home.name}</button><b>{v.home_score} - {v.away_score}</b><button className="s sm" onClick={() => save({ away_score: v.away_score + 1 })}>+1 {m.away.name}</button></div>
    <div className="f2"><div><label>Home</label><input type="number" value={v.home_score} onChange={e => setV({ ...v, home_score: +e.target.value })} /></div><div><label>Away</label><input type="number" value={v.away_score} onChange={e => setV({ ...v, away_score: +e.target.value })} /></div>
      <div><label>Minute</label><input type="number" value={v.minute} onChange={e => setV({ ...v, minute: e.target.value })} /></div>
      <div><label>Status</label><select value={v.status} onChange={e => setV({ ...v, status: e.target.value })}>{['scheduled', 'live', 'halftime', 'finished', 'postponed', 'cancelled'].map(s => <option key={s}>{s}</option>)}</select></div></div>
    <div className="row" style={{ marginTop: 8 }}><button onClick={() => save()}>Update</button><span className={msg.startsWith('Error') ? 'err' : 'mu'}>{msg}</span></div></div>;
}
export default function LiveScores() {
  const s = useQuery(() => { const a = new Date(Date.now() - 864e5).toISOString(), b = new Date(Date.now() + 2 * 864e5).toISOString();
    return q(supabase.from('matches').select('id,kickoff_at,status,minute,home_score,away_score,home:teams!matches_home_team_id_fkey(name),away:teams!matches_away_team_id_fkey(name)').or(`status.in.(live,halftime),and(kickoff_at.gte.${a},kickoff_at.lte.${b})`).order('kickoff_at')); });
  return <div><h2>Live scores</h2><p className="mu">Matches live now or within ±1 day. Updates push to visitors in real time. Setting a match to "finished" updates standings automatically.</p>
    <Q s={s} empty="No matches in this window. Add fixtures under Fixtures & results.">{d => d.map(m => <Row key={m.id + m.status + m.home_score + m.away_score} m={m} done={s.reload} />)}</Q></div>;
}
