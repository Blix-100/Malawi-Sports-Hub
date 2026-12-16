import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, q } from '../lib/supabase';
import { useQuery } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import { Q } from '../components/ui';

export default function Scouts() {
  const { user, isScout } = useAuth();
  const obs = useQuery(() => q(supabase.from('scout_observations').select('id,notes,strengths,potential,is_featured,created_at,players(full_name,slug,position,teams(name)),scout_profiles(display_name,organisation)').eq('is_approved', true).order('created_at', { ascending: false })));
  const prof = useQuery(async () => user ? (await q(supabase.from('scout_profiles').select('*').eq('user_id', user.id)))[0] || null : null, [user?.id]);
  return <><h1>SCOUTS</h1><p className="mu">Talent discovery by verified scouts. Observations are reviewed before they appear. Minors appear only with guardian consent on file.</p>
    {isScout && <ScoutPanel user={user} prof={prof} />}
    <Q s={obs} empty="No approved scouting reports yet.">{d => <div className="grid">{d.map(o => <div key={o.id} className="card"><Link to={`/player/${o.players.slug}`}><b>{o.players.full_name}</b></Link> <span className="mu">{o.players.position} · {o.players.teams?.name}</span>{o.is_featured && <span className="badge official" style={{ marginLeft: 6 }}>featured</span>}
      <p>{o.notes}</p>{o.strengths && <div className="mu">Strengths: {o.strengths}</div>}<div className="mu">Potential {o.potential ?? '–'}/10 · {o.scout_profiles?.display_name}{o.scout_profiles?.organisation ? `, ${o.scout_profiles.organisation}` : ''}</div></div>)}</div>}</Q></>;
}
function ScoutPanel({ user, prof }) {
  const [msg, setMsg] = useState(''); const [f, setF] = useState({ q: '', notes: '', strengths: '', potential: 7, name: '', org: '' });
  const found = useQuery(async () => f.q.length < 2 ? [] : q(supabase.from('players').select('id,full_name,teams(name)').ilike('full_name', `%${f.q}%`).limit(6)), [f.q]);
  const [pid, setPid] = useState('');
  return <Q s={prof}>{p => <div className="card"><h3>Scout panel</h3>{!p ? <><p className="mu">Create your scout profile. It must be verified before you can submit observations.</p>
    <div className="f2"><div><label>Display name</label><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div><div><label>Organisation</label><input value={f.org} onChange={e => setF({ ...f, org: e.target.value })} /></div></div>
    <button disabled={!f.name} onClick={async () => { const { error } = await supabase.from('scout_profiles').insert({ user_id: user.id, display_name: f.name, organisation: f.org || null }); setMsg(error ? error.message : 'Profile created, awaiting verification.'); prof.reload?.(); }}>Create profile</button></>
    : !p.is_verified ? <p className="mu">Your profile is awaiting verification.</p> : <>
      <label>Find player</label><input value={f.q} onChange={e => setF({ ...f, q: e.target.value })} placeholder="Type a name" />
      <Q s={found}>{d => <div className="row">{d.map(x => <button key={x.id} className={pid === x.id ? '' : 's'} onClick={() => setPid(x.id)}>{x.full_name} {x.teams?.name && `(${x.teams.name})`}</button>)}</div>}</Q>
      <label>Observation</label><textarea rows={3} value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} /><div className="f2"><div><label>Strengths</label><input value={f.strengths} onChange={e => setF({ ...f, strengths: e.target.value })} /></div><div><label>Potential (1-10)</label><input type="number" min="1" max="10" value={f.potential} onChange={e => setF({ ...f, potential: +e.target.value })} /></div></div>
      <button disabled={!pid || !f.notes} onClick={async () => { const { error } = await supabase.from('scout_observations').insert({ scout_id: p.id, player_id: pid, notes: f.notes, strengths: f.strengths || null, potential: f.potential }); setMsg(error ? error.message : 'Submitted for review.'); }}>Submit</button></>}
    {msg && <p className="mu">{msg}</p>}</div>}</Q>;
}
