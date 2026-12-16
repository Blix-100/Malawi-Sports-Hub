import { useState } from 'react';
import { supabase, q } from '../lib/supabase';
import { useQuery } from '../lib/hooks';
import { Q, Empty } from '../components/ui';
import { STAT_FIELDS, POSITIONS } from '../lib/sports';
import { fmtDate } from '../lib/time';

export default function StatsEntry() {
  const [sid, setSid] = useState(''), [mid, setMid] = useState(''), [tid, setTid] = useState(''), [rows, setRows] = useState({}), [ts, setTs] = useState({}), [msg, setMsg] = useState('');
  const seasons = useQuery(() => q(supabase.from('competition_seasons').select('id,label,competitions(name,sports(slug))').order('created_at', { ascending: false })));
  const matches = useQuery(async () => sid ? q(supabase.from('matches').select('id,kickoff_at,status,home_team_id,away_team_id,home:teams!matches_home_team_id_fkey(name),away:teams!matches_away_team_id_fkey(name)').eq('season_id', sid).order('kickoff_at', { ascending: false })) : [], [sid]);
  const match = (matches.data || []).find(m => m.id === mid);
  const sport = (seasons.data || []).find(s => s.id === sid)?.competitions.sports.slug;
  const fields = STAT_FIELDS[sport] || [];
  const load = useQuery(async () => {
    if (!mid || !tid) return null;
    const sq = await q(supabase.from('squads').select('player_id,position,players(full_name,position)').eq('season_id', sid).eq('team_id', tid));
    let players = sq.map(s => ({ id: s.player_id, name: s.players.full_name, pos: s.position || s.players.position }));
    if (!players.length) players = (await q(supabase.from('players').select('id,full_name,position').eq('team_id', tid))).map(p => ({ id: p.id, name: p.full_name, pos: p.position }));
    const ex = await q(supabase.from('player_match_statistics').select('*').eq('match_id', mid).eq('team_id', tid));
    const t = await q(supabase.from('team_match_statistics').select('*').eq('match_id', mid).eq('team_id', tid));
    const r = {}; players.forEach(p => { const e = ex.find(x => x.player_id === p.id); r[p.id] = { minutes: e?.minutes ?? '', position: e?.position || p.pos || '', stats: { ...(e?.stats || {}) } }; });
    setRows(r); setTs(t[0] || { possession: '', shots: '', shots_on_target: '', clean_sheet: false }); return players; }, [mid, tid]);
  const setCell = (id, k, v, isStat) => setRows(r => ({ ...r, [id]: isStat ? { ...r[id], stats: { ...r[id].stats, [k]: v } } : { ...r[id], [k]: v } }));
  const save = async () => { setMsg('');
    try { const out = Object.entries(rows).filter(([, v]) => Number(v.minutes) > 0).map(([player_id, v]) => ({ match_id: mid, team_id: tid, player_id, position: v.position || null, minutes: Number(v.minutes), started: Number(v.minutes) >= 45,
        stats: Object.fromEntries(Object.entries(v.stats).filter(([, x]) => x !== '' && x != null).map(([k, x]) => [k, Number(x)])), verification_status: 'admin_entered', source_name: 'Admin entry' }));
      if (out.length) await q(supabase.from('player_match_statistics').upsert(out, { onConflict: 'match_id,player_id' }));
      await q(supabase.from('team_match_statistics').upsert({ match_id: mid, team_id: tid, possession: ts.possession === '' ? null : Number(ts.possession), shots: ts.shots === '' ? null : Number(ts.shots), shots_on_target: ts.shots_on_target === '' ? null : Number(ts.shots_on_target), clean_sheet: !!ts.clean_sheet, verification_status: 'admin_entered', source_name: 'Admin entry' }, { onConflict: 'match_id,team_id' }));
      setMsg(`Saved ${out.length} player rows. Run the rating engine to refresh ratings.`); } catch (e) { setMsg('Error: ' + e.message); } };
  return <div><h2>Player statistics</h2><p className="mu">Enter statistics from a scoresheet or official report. Leave blank what you do not have. Clean sheets are only accepted for goalkeepers (position GK).</p>
    <div className="card f2"><div><label>Season</label><select value={sid} onChange={e => { setSid(e.target.value); setMid(''); setTid(''); }}><option value="">Select…</option>{(seasons.data || []).map(s => <option key={s.id} value={s.id}>{s.competitions.name} {s.label}</option>)}</select></div>
      <div><label>Match</label><select value={mid} onChange={e => { setMid(e.target.value); setTid(''); }}><option value="">Select…</option>{(matches.data || []).map(m => <option key={m.id} value={m.id}>{m.home.name} v {m.away.name} ({fmtDate(m.kickoff_at)}, {m.status})</option>)}</select></div>
      <div><label>Team</label><select value={tid} onChange={e => setTid(e.target.value)}><option value="">Select…</option>{match && [[match.home_team_id, match.home.name], [match.away_team_id, match.away.name]].map(([i, n]) => <option key={i} value={i}>{n}</option>)}</select></div></div>
    {match && match.status !== 'finished' && <div className="err">This match is not marked finished; leaderboards only count finished matches.</div>}
    {tid && <Q s={load}>{players => !players?.length ? <Empty>No players found. Add players to this team (Admin → Players, Squads).</Empty> : <><div className="card tw"><table><thead><tr><th>Player</th><th>Pos</th><th>Min</th>{fields.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead><tbody>
      {players.map(p => <tr key={p.id}><td>{p.name}</td><td><select style={{ width: 80 }} value={rows[p.id]?.position || ''} onChange={e => setCell(p.id, 'position', e.target.value)}><option value="">–</option>{(POSITIONS[sport] || []).map(x => <option key={x}>{x}</option>)}</select></td>
        <td><input style={{ width: 64 }} type="number" min="0" value={rows[p.id]?.minutes ?? ''} onChange={e => setCell(p.id, 'minutes', e.target.value)} /></td>
        {fields.map(([k]) => <td key={k}><input style={{ width: 70 }} type="number" min="0" value={rows[p.id]?.stats?.[k] ?? ''} onChange={e => setCell(p.id, k, e.target.value, true)} /></td>)}</tr>)}</tbody></table></div>
      <div className="card"><h3>Team statistics</h3><div className="f2"><div><label>Possession %</label><input type="number" value={ts.possession ?? ''} onChange={e => setTs({ ...ts, possession: e.target.value })} /></div><div><label>Shots</label><input type="number" value={ts.shots ?? ''} onChange={e => setTs({ ...ts, shots: e.target.value })} /></div><div><label>Shots on target</label><input type="number" value={ts.shots_on_target ?? ''} onChange={e => setTs({ ...ts, shots_on_target: e.target.value })} /></div></div>
        <label><input type="checkbox" checked={!!ts.clean_sheet} onChange={e => setTs({ ...ts, clean_sheet: e.target.checked })} /> Team clean sheet (separate from goalkeeper clean sheets)</label></div>
      <button onClick={save}>Save statistics</button></>}</Q>}
    {msg && <p className={msg.startsWith('Error') ? 'err' : 'mu'}>{msg}</p>}</div>;
}
