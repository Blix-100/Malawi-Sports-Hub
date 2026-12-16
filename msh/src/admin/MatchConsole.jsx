import { useState } from 'react';
import { supabase, q } from '../lib/supabase';
import { useQuery, useRealtime, useTick } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import { Q, Shield, Modal, Empty, MATCH_SEL } from '../components/ui';
import { liveMinute, minuteNumber, fmtDT } from '../lib/time';
import { Icon, EvIcon } from '../components/Icons';

const SEL = MATCH_SEL + ',competition_seasons(competitions(sports(slug)))';

function EventModal({ m, kind, team, sport, onClose, onDone }) {
  const T = team === 'home' ? m.home : m.away, minute = minuteNumber(m) || '';
  const [f, setF] = useState({ type: sport === 'basketball' ? 'basket' : 'goal', points: 2, player: '', assist: '', out: '', card: 'yellow_card', minute }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const players = useQuery(async () => { const sq = await q(supabase.from('squads').select('shirt_number,players(id,full_name)').eq('team_id', T.id).eq('season_id', m.season_id));
    const list = sq.length ? sq.map(s => ({ id: s.players.id, name: s.players.full_name, n: s.shirt_number })) : (await q(supabase.from('players').select('id,full_name,shirt_number').eq('team_id', T.id).order('full_name'))).map(p => ({ id: p.id, name: p.full_name, n: p.shirt_number }));
    return list.sort((a, b) => (a.n ?? 999) - (b.n ?? 999) || a.name.localeCompare(b.name)); }, [T.id]);
  const opt = (list, skip) => (list || []).filter(p => p.id !== skip).map(p => <option key={p.id} value={p.id}>{p.n ? `#${p.n} ` : ''}{p.name}</option>);
  const save = async () => { setErr(''); setBusy(true); const nn = (x) => x === '' ? null : x; const mn = f.minute === '' ? null : Number(f.minute);
    let r;
    if (kind === 'goal') r = await supabase.rpc('match_goal', { p_match: m.id, p_team: T.id, p_player: nn(f.player), p_assist: nn(f.assist), p_minute: mn, p_type: f.type, p_points: Number(f.points) });
    else if (kind === 'card') r = await supabase.rpc('match_event', { p_match: m.id, p_team: T.id, p_player: nn(f.player), p_type: f.card, p_minute: mn });
    else { if (!f.player || !f.out) { setBusy(false); return setErr('Choose both players'); } r = await supabase.rpc('match_sub', { p_match: m.id, p_team: T.id, p_in: f.player, p_out: f.out, p_minute: mn }); }
    setBusy(false); if (r.error) return setErr(r.error.message); onDone(); };
  const title = kind === 'goal' ? (sport === 'basketball' ? 'Basket' : 'Goal') : kind === 'card' ? 'Card' : 'Substitution';
  return <Modal onClose={onClose}><h3>{title} · {T.name}</h3>
    {kind === 'goal' && <div className="f2"><div><label>Type</label><select value={f.type} onChange={e => setF({ ...f, type: e.target.value })}>{sport === 'basketball' ? <option value="basket">Basket</option> : <><option value="goal">Goal</option><option value="penalty_goal">Penalty</option><option value="own_goal">Own goal (credited to opponent)</option></>}</select></div>
      {f.type === 'basket' && <div><label>Points</label><select value={f.points} onChange={e => setF({ ...f, points: e.target.value })}><option>1</option><option>2</option><option>3</option></select></div>}</div>}
    {kind === 'card' && <><label>Card</label><select value={f.card} onChange={e => setF({ ...f, card: e.target.value })}><option value="yellow_card">Yellow card</option><option value="red_card">Red card</option><option value="penalty_missed">Penalty missed</option></select></>}
    <label>{kind === 'sub' ? 'Player coming ON' : kind === 'goal' ? 'Scorer' : 'Player'}</label><select value={f.player} onChange={e => setF({ ...f, player: e.target.value })}><option value="">{kind === 'goal' ? 'Unknown / not yet entered' : 'Select…'}</option>{opt(players.data, kind === 'sub' ? f.out : null)}</select>
    {kind === 'goal' && f.type !== 'own_goal' && <><label>Assist (optional)</label><select value={f.assist} onChange={e => setF({ ...f, assist: e.target.value })}><option value="">No assist</option>{opt(players.data, f.player)}</select></>}
    {kind === 'sub' && <><label>Player going OFF</label><select value={f.out} onChange={e => setF({ ...f, out: e.target.value })}><option value="">Select…</option>{opt(players.data, f.player)}</select></>}
    <label>Minute</label><input type="number" min="1" value={f.minute} onChange={e => setF({ ...f, minute: e.target.value })} />
    {!(players.data || []).length && !players.loading && <p className="mu">No players are linked to this team yet. You can still record the event without a player.</p>}
    {err && <div className="err" style={{ marginTop: 8 }}>{err}</div>}
    <div className="row" style={{ marginTop: 12 }}><button disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button><button className="s" onClick={onClose}>Cancel</button></div></Modal>;
}

function MatchCard({ m, reload }) {
  useTick(15000); const [modal, setModal] = useState(null); const [msg, setMsg] = useState(''); const [clock, setClock] = useState('');
  const sport = m.competition_seasons?.competitions?.sports?.slug || 'football';
  const ev = useQuery(() => q(supabase.from('match_events').select('id,event_type,minute,points,team_id,players!match_events_player_id_fkey(full_name),assist:players!match_events_assist_player_id_fkey(full_name),out:players!match_events_player_out_id_fkey(full_name)').eq('match_id', m.id).order('created_at', { ascending: false }).limit(6)), [m.id, m.home_score, m.away_score, m.status]);
  const run = async (fn, args = {}) => { setMsg(''); const { error } = await supabase.rpc(fn, { p_match: m.id, ...args }); if (error) setMsg('Error: ' + error.message); else { reload(); ev.reload(); } };
  const live = m.status === 'live', ht = m.status === 'halftime', second = (m.clock_offset || 0) >= 45, on = live || ht;
  const done = () => { setModal(null); reload(); ev.reload(); };
  const label = e => `${e.minute ? e.minute + "' " : ''}${e.event_type === 'substitution' ? `${e.players?.full_name || '?'} on, ${e.out?.full_name || '?'} off` : (e.players?.full_name || e.event_type.replace('_', ' '))}${e.assist ? ` (assist ${e.assist.full_name})` : ''}${e.event_type === 'own_goal' ? ' (og)' : ''}`;
  return <div className="mc"><div className="top2"><div className="t"><Shield team={m.home} size={44} />{m.home.name}</div>
    <div><div className="big">{m.home_score ?? 0} - {m.away_score ?? 0}</div><div className="clk">{live ? <><span className="dot" />{liveMinute(m)}</> : ht ? 'HALF TIME' : m.status === 'finished' ? 'FULL TIME' : fmtDT(m.kickoff_at)}</div></div>
    <div className="t"><Shield team={m.away} size={44} />{m.away.name}</div></div>
    <div className="acts">
      {m.status === 'scheduled' && <button className="phase" onClick={() => run('match_start')}><Icon name="play" size={16} /> Kick off</button>}
      {live && !second && <button className="phase" onClick={() => run('match_halftime')}><Icon name="pause" size={16} /> Half time</button>}
      {ht && <button className="phase" onClick={() => run('match_second_half')}><Icon name="play" size={16} /> Start second half</button>}
      {live && second && <button className="phase" onClick={() => { if (confirm('End the match? The league table will update.')) run('match_finish'); }}><Icon name="stop" size={16} /> Full time</button>}
      {on && <><button onClick={() => setModal({ kind: 'goal', team: 'home' })}><EvIcon type={sport === 'basketball' ? 'basket' : 'goal'} size={18} /> {sport === 'basketball' ? 'Basket' : 'Goal'}: {m.home.name}</button><button onClick={() => setModal({ kind: 'goal', team: 'away' })}><EvIcon type={sport === 'basketball' ? 'basket' : 'goal'} size={18} /> {sport === 'basketball' ? 'Basket' : 'Goal'}: {m.away.name}</button>
        <button className="card" onClick={() => setModal({ kind: 'card', team: 'home' })}>{<EvIcon type="yellow_card" size={18} />} Card: {m.home.name}</button><button className="card" onClick={() => setModal({ kind: 'card', team: 'away' })}>{<EvIcon type="yellow_card" size={18} />} Card: {m.away.name}</button>
        <button className="s" onClick={() => setModal({ kind: 'sub', team: 'home' })}>{<Icon name="swap" size={18} />} Sub: {m.home.name}</button><button className="s" onClick={() => setModal({ kind: 'sub', team: 'away' })}>{<Icon name="swap" size={18} />} Sub: {m.away.name}</button>
        <button className="s" onClick={() => run('match_undo')}>{<Icon name="undo" size={18} />} Undo last event</button></>}</div>
    {live && <div className="row" style={{ padding: '0 12px 12px' }}><span className="mu">Clock wrong?</span><input style={{ width: 90 }} type="number" placeholder="minute" value={clock} onChange={e => setClock(e.target.value)} /><button className="s sm" disabled={!clock} onClick={() => { run('match_set_clock', { p_minute: Number(clock) }); setClock(''); }}>Set clock</button></div>}
    {msg && <div className="err" style={{ margin: '0 12px 12px' }}>{msg}</div>}
    <div className="evs">{(ev.data || []).length ? ev.data.map(e => <div key={e.id}><EvIcon type={e.event_type} size={15} /> {label(e)}</div>) : <span className="mu">No events yet</span>}</div>
    {modal && <EventModal m={m} kind={modal.kind} team={modal.team} sport={sport} onClose={() => setModal(null)} onDone={done} />}</div>;
}

export default function MatchConsole() {
  const { user, isEditor } = useAuth();
  const list = useQuery(async () => {
    let qy = supabase.from('matches').select(SEL).order('kickoff_at');
    if (!isEditor) { const a = await q(supabase.from('match_assignments').select('match_id').eq('user_id', user.id)); if (!a.length) return []; qy = qy.in('id', a.map(x => x.match_id)).in('status', ['scheduled', 'live', 'halftime']); }
    else { const a = new Date(Date.now() - 864e5).toISOString(), b = new Date(Date.now() + 2 * 864e5).toISOString(); qy = qy.or(`status.in.(live,halftime),and(kickoff_at.gte.${a},kickoff_at.lte.${b})`); }
    return q(qy); }, [isEditor]);
  useRealtime('matches', () => list.reload());
  return <div><h2>Match console</h2><p className="mu">Run live matches from your phone: kick off, record goals with scorer and assist, cards and substitutions, then half time and full time. Visitors see every change instantly and goal alerts fire automatically. {!isEditor && 'You can only see matches assigned to you.'}</p>
    <Q s={list} empty={isEditor ? 'No matches live or scheduled around today. Add fixtures under Fixtures & results.' : 'No matches are assigned to you right now.'}>{d => d.map(m => <MatchCard key={m.id} m={m} reload={list.reload} />)}</Q></div>;
}
